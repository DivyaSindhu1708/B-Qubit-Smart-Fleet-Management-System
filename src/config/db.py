# backend/src/config/db.py
import os
import uuid

# Try to optionally use pymongo (if installed and MONGO_URI provided).
try:
    from pymongo import MongoClient
    PYMONGO_AVAILABLE = True
except Exception:
    PYMONGO_AVAILABLE = False

MONGO_URI = os.getenv("MONGO_URI", "").strip()
DB_NAME = os.getenv("DB_NAME", "qubit_fleet_db")


class SimpleCollection:
    """
    Minimal wrapper that behaves like a tiny subset of pymongo.Collection.
    Fallback store if Mongo isn't configured/available.
    """
    def __init__(self, name, pymongo_col=None):
        self.name = name
        self.pymongo_col = pymongo_col
        self._store = {}  # id -> doc

    def insert_one(self, doc):
        if self.pymongo_col is not None:
            res = self.pymongo_col.insert_one(doc)
            return res
        _id = uuid.uuid4().hex
        d = dict(doc)
        d["_id"] = _id
        self._store[_id] = d
        class R:
            inserted_id = _id
        return R()

    def find_one(self, filter):
        if self.pymongo_col is not None:
            return self.pymongo_col.find_one(filter)
        # simple equality match
        for d in self._store.values():
            ok = True
            for k, v in (filter or {}).items():
                if k not in d or d[k] != v:
                    ok = False
                    break
            if ok:
                return dict(d)
        return None

    def find(self, filter=None):
        if self.pymongo_col is not None:
            return list(self.pymongo_col.find(filter or {}))
        results = []
        for d in self._store.values():
            if not filter:
                results.append(dict(d))
                continue
            ok = True
            for k, v in filter.items():
                if k not in d or d[k] != v:
                    ok = False
                    break
            if ok:
                results.append(dict(d))
        return results

    def update_one(self, filter, update):
        # support {"$set": {...}}
        if self.pymongo_col is not None:
            return self.pymongo_col.update_one(filter, update)
        # find first matching
        target = None
        for _id, d in self._store.items():
            match = True
            for k, v in (filter or {}).items():
                if k not in d or d[k] != v:
                    match = False
                    break
            if match:
                target = _id
                break
        if not target:
            return None
        # handle $set
        if isinstance(update, dict) and "$set" in update:
            for k, v in update["$set"].items():
                self._store[target][k] = v
        else:
            # naive set-style
            for k, v in update.items():
                self._store[target][k] = v
        class R:
            matched_count = 1
            modified_count = 1
        return R()

# Setup collections
if PYMONGO_AVAILABLE and MONGO_URI:
    try:
        client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=3000)
        db = client[DB_NAME]
        users_col = SimpleCollection("users", pymongo_col=db["users"])
        vehicles_col = SimpleCollection("vehicles", pymongo_col=db["vehicles"])
        deliveries_col = SimpleCollection("deliveries", pymongo_col=db["deliveries"])
        payments_col = SimpleCollection("payments", pymongo_col=db["payments"])
        history_col = SimpleCollection("history", pymongo_col=db["history"])
    except Exception:
        # fallback to in-memory
        users_col = SimpleCollection("users")
        vehicles_col = SimpleCollection("vehicles")
        deliveries_col = SimpleCollection("deliveries")
        payments_col = SimpleCollection("payments")
        history_col = SimpleCollection("history")
else:
    # use in-memory storage (no external DB required)
    users_col = SimpleCollection("users")
    vehicles_col = SimpleCollection("vehicles")
    deliveries_col = SimpleCollection("deliveries")
    payments_col = SimpleCollection("payments")
    history_col = SimpleCollection("history")
