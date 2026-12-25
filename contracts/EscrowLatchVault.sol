// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import { IPrimusZKTLS, Attestation } from "@primuslabs/zktls-contracts/src/IPrimusZKTLS.sol";

interface IERC20Minimal {
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function transfer(address to, uint256 amount) external returns (bool);
}

contract EscrowLatchVault {
    enum OrderStatus {
        OPEN,
        LOCKED,
        RELEASED,
        CANCELED
    }

    struct EscrowOrder {
        address seller;
        address buyer;
        address token;
        uint256 tokenAmount;
        uint256 fiatCentsRequired;
        bytes32 railHash;
        bytes32 recipientTagHash;
        uint64 lockDurationSec;
        uint64 lockExpiresAt;
        OrderStatus status;
    }

    address public immutable primusVerifier;
    uint64 public constant MAX_ATTESTATION_AGE = 15 minutes;

    uint256 public nextOrderId = 1;
    mapping(uint256 => EscrowOrder) public orders;
    mapping(bytes32 => bool) public usedPaymentNullifiers;

    event EscrowOrderCreated(
        uint256 indexed orderId,
        address indexed seller,
        address indexed token,
        uint256 tokenAmount,
        uint256 fiatCentsRequired,
        bytes32 railHash,
        bytes32 recipientTagHash
    );

    event EscrowOrderLocked(
        uint256 indexed orderId,
        address indexed buyer,
        uint64 lockExpiresAt
    );

    event EscrowLockReleased(
        uint256 indexed orderId,
        address indexed previousBuyer
    );

    event EscrowOrderSettled(
        uint256 indexed orderId,
        address indexed seller,
        address indexed buyer,
        uint256 tokenAmount,
        bytes32 paymentNullifier
    );

    event EscrowOrderCanceled(uint256 indexed orderId, address indexed seller);

    constructor(address _primusVerifier) {
        require(_primusVerifier != address(0), "ZeroVerifier");
        primusVerifier = _primusVerifier;
    }

    function createEscrowOrder(
        address token,
        uint256 tokenAmount,
        uint256 fiatCentsRequired,
        bytes32 railHash,
        bytes32 recipientTagHash,
        uint64 lockDurationSec
    ) external returns (uint256 orderId) {
        require(token != address(0), "InvalidToken");
        require(tokenAmount > 0, "InvalidTokenAmount");
        require(fiatCentsRequired > 0, "InvalidFiatAmount");
        require(lockDurationSec >= 10 minutes && lockDurationSec <= 2 hours, "InvalidLockWindow");

        require(
            IERC20Minimal(token).transferFrom(msg.sender, address(this), tokenAmount),
            "EscrowDepositFailed"
        );

        orderId = nextOrderId++;
        orders[orderId] = EscrowOrder({
            seller: msg.sender,
            buyer: address(0),
            token: token,
            tokenAmount: tokenAmount,
            fiatCentsRequired: fiatCentsRequired,
            railHash: railHash,
            recipientTagHash: recipientTagHash,
            lockDurationSec: lockDurationSec,
            lockExpiresAt: 0,
            status: OrderStatus.OPEN
        });

        emit EscrowOrderCreated(
            orderId,
            msg.sender,
            token,
            tokenAmount,
            fiatCentsRequired,
            railHash,
            recipientTagHash
        );
    }

    function lockEscrowOrder(uint256 orderId) external {
        EscrowOrder storage order = orders[orderId];
        require(order.seller != address(0), "OrderNotFound");
        require(order.seller != msg.sender, "SellerCannotBuy");

        if (order.status == OrderStatus.LOCKED && block.timestamp > order.lockExpiresAt) {
            emit EscrowLockReleased(orderId, order.buyer);
            order.status = OrderStatus.OPEN;
            order.buyer = address(0);
        }

        require(order.status == OrderStatus.OPEN, "OrderNotOpen");
        order.buyer = msg.sender;
        order.lockExpiresAt = uint64(block.timestamp) + order.lockDurationSec;
        order.status = OrderStatus.LOCKED;

        emit EscrowOrderLocked(orderId, msg.sender, order.lockExpiresAt);
    }

    function releaseWithProof(
        uint256 orderId,
        bytes32 paymentNullifier,
        Attestation calldata attestation
    ) external returns (bytes32 settledNullifier) {
        EscrowOrder storage order = orders[orderId];
        require(order.status == OrderStatus.LOCKED, "OrderNotLocked");
        require(block.timestamp <= order.lockExpiresAt, "LockWindowExpired");
        require(attestation.recipient == order.buyer, "RecipientMismatch");
        require(msg.sender == order.buyer, "OnlyLockedBuyer");
        require(paymentNullifier != bytes32(0), "EmptyNullifier");
        require(!usedPaymentNullifiers[paymentNullifier], "PaymentAlreadyUsed");

        uint64 attestedSec = uint64(attestation.timestamp / 1000);
        require(attestedSec + MAX_ATTESTATION_AGE >= block.timestamp, "AttestationExpired");

        IPrimusZKTLS(primusVerifier).verifyAttestation(attestation);

        bytes32 attestationNullifier = keccak256(
            abi.encode(
                paymentNullifier,
                attestation.recipient,
                attestation.request.url,
                attestation.data,
                attestation.timestamp
            )
        );
        require(!usedPaymentNullifiers[attestationNullifier], "AttestationReplayed");

        usedPaymentNullifiers[paymentNullifier] = true;
        usedPaymentNullifiers[attestationNullifier] = true;
        order.status = OrderStatus.RELEASED;

        require(
            IERC20Minimal(order.token).transfer(order.buyer, order.tokenAmount),
            "EscrowPayoutFailed"
        );

        emit EscrowOrderSettled(
            orderId,
            order.seller,
            order.buyer,
            order.tokenAmount,
            paymentNullifier
        );
        return paymentNullifier;
    }

    function cancelOpenOrder(uint256 orderId) external {
        EscrowOrder storage order = orders[orderId];
        require(order.seller == msg.sender, "OnlySeller");

        if (order.status == OrderStatus.LOCKED && block.timestamp > order.lockExpiresAt) {
            order.status = OrderStatus.OPEN;
            order.buyer = address(0);
        }

        require(order.status == OrderStatus.OPEN, "CannotCancelLockedOrder");
        order.status = OrderStatus.CANCELED;

        require(
            IERC20Minimal(order.token).transfer(order.seller, order.tokenAmount),
            "RefundTransferFailed"
        );

        emit EscrowOrderCanceled(orderId, msg.sender);
    }
}
