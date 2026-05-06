from pymongo import MongoClient
from core.config import config

class MongoDBConnection:
    _instance = None
    _client = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(MongoDBConnection, cls).__new__(cls)
            cls._instance._client = MongoClient(config.MONGODB_URI)
        return cls._instance

    @property
    def db(self):
        return self._client[config.MONGODB_DB]

    def close(self):
        if self._client:
            self._client.close()

# Singleton accessor
db_conn = MongoDBConnection()
