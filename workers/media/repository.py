"""Worker database role executes narrow functions; never shares credentials with decoders."""

import os

import psycopg2
from psycopg2.extras import Json


class Repository:
    def __init__(self):
        self.connection = psycopg2.connect(os.environ["MEDIA_WORKER_DSN"], connect_timeout=10)
        self.connection.autocommit = True
        with self.connection.cursor() as cursor:
            cursor.execute("select current_user")
            if cursor.fetchone()[0] != "media_worker":
                self.connection.close()
                raise RuntimeError(
                    "Use the dedicated media_worker database login, not postgres/service_role."
                )

    def call(self, name, *args):
        allowed = {
            "media_claim_job",
            "media_assess_text",
            "media_finish_job",
            "media_fail_job",
            "media_heartbeat_job",
            "media_worker_readiness",
        }
        if name not in allowed:
            raise ValueError("Unsupported worker function")
        with self.connection.cursor() as cursor:
            parameters = [Json(value) if isinstance(value, dict) else value for value in args]
            cursor.execute(
                "select public." + name + "(" + ",".join(["%s"] * len(args)) + ")", parameters
            )
            return cursor.fetchone()[0]
