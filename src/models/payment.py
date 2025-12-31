# backend/src/models/payment.py
from ..config.db import payments_col

def create_payment(data):
    res = payments_col.insert_one(data)
    return str(res.inserted_id)

def list_payments(query=None):
    return payments_col.find(query or {})
