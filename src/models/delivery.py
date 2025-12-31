# backend/src/models/delivery.py
from ..config.db import deliveries_col

def create_delivery(data):
    res = deliveries_col.insert_one(data)
    return str(res.inserted_id)

def list_deliveries(query=None):
    return deliveries_col.find(query or {})

def get_delivery(delivery_id):
    return deliveries_col.find_one({"_id": delivery_id})

def update_delivery(delivery_id, update):
    deliveries_col.update_one({"_id": delivery_id}, {"$set": update})
    return True
