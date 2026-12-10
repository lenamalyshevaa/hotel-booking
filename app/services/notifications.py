"""Уведомления о событиях с бронями.

Функции вызываются только ПОСЛЕ commit: если транзакция откатится,
уведомление о том, чего не произошло, не уйдёт.
Пока событие пишется в лог. Позже здесь же будет отправка
клиентам по WebSocket (событие booking.status_changed из ТЗ).
"""

import json
import logging
from datetime import UTC, datetime
from decimal import Decimal

logger = logging.getLogger("app.notifications")


def notify_status_changed(booking_id: int, old_status: str, new_status: str) -> None:
    event = {
        "event": "booking.status_changed",
        "booking_id": booking_id,
        "old_status": old_status,
        "new_status": new_status,
        "timestamp": datetime.now(UTC).isoformat(timespec="seconds"),
    }
    logger.info(json.dumps(event))


def notify_payment_added(booking_id: int, amount: Decimal, remaining: Decimal) -> None:
    event = {
        "event": "booking.payment_added",
        "booking_id": booking_id,
        "amount": str(amount),
        "remaining": str(remaining),
        "timestamp": datetime.now(UTC).isoformat(timespec="seconds"),
    }
    logger.info(json.dumps(event))
