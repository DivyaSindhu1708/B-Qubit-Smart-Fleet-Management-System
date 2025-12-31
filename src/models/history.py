# backend/src/models/history.py
from ..config.db import history_col

def log_event(event):
    # event is a dict
    history_col.insert_one(event)
    return True

def get_history(limit=50):
    res = history_col.find()
    # for in-memory store, we don't have sort; return last N by insertion order:
    if isinstance(res, list):
        return res[-limit:]
    return res
