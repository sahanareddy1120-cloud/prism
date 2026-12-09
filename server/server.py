from flask import Flask, request, jsonify
import sqlite3
from datetime import datetime
from pathlib import Path
from flask_cors import CORS


# ============================================================
# PRISM PRIVACY SERVER
# ============================================================

app = Flask(__name__)
CORS(
    app,
    resources={
        r"/*": {
            "origins": "*"
        }
    }
)


# ============================================================
# DATABASE
# ============================================================

BASE_DIR = Path(__file__).resolve().parent
DATABASE = BASE_DIR / "prism.db"


def get_db_connection():
    connection = sqlite3.connect(str(DATABASE))

    connection.row_factory = sqlite3.Row

    return connection


def initialize_database():

    connection = get_db_connection()

    connection.execute(
        """
        CREATE TABLE IF NOT EXISTS privacy_events (

            id INTEGER PRIMARY KEY AUTOINCREMENT,

            timestamp TEXT NOT NULL,

            pii_type TEXT NOT NULL,

            safe_value TEXT NOT NULL,

            original_pii_received INTEGER NOT NULL,

            status TEXT NOT NULL

        )
        """
    )

    connection.commit()

    connection.close()


# ============================================================
# CORS
# ============================================================

@app.after_request
def add_cors_headers(response):

    response.headers["Access-Control-Allow-Origin"] = "*"

    response.headers["Access-Control-Allow-Headers"] = (
        "Content-Type"
    )

    response.headers["Access-Control-Allow-Methods"] = (
        "GET, POST, OPTIONS"
    )

    return response


# ============================================================
# HOME / HEALTH CHECK
# ============================================================

@app.route("/", methods=["GET"])
def home():

    return jsonify(
        {
            "service": "PRISM Privacy Server",

            "status": "running",

            "database": "SQLite",

            "database_path": str(DATABASE),

            "privacy_mode": "sanitized-only"
        }
    )


# ============================================================
# PRIVACY ENDPOINT
# ============================================================

@app.route(
    "/privacy",
    methods=["POST", "OPTIONS"]
)
def privacy():

    # --------------------------------------------------------
    # Handle browser CORS preflight request
    # --------------------------------------------------------

    if request.method == "OPTIONS":

        return jsonify(
            {
                "success": True
            }
        )


    # --------------------------------------------------------
    # Read JSON
    # --------------------------------------------------------

    data = request.get_json(
        silent=True
    )


    if not data:

        return jsonify(
            {
                "success": False,

                "message":
                    "No data received."
            }
        ), 400


    if not isinstance(data, dict):

        return jsonify(
            {
                "success": False,

                "message":
                    "Invalid data format."
            }
        ), 400


    # --------------------------------------------------------
    # Validate that ONLY sanitized values are received
    # --------------------------------------------------------

    allowed_pii_types = {
        "PERSON",
        "EMAIL",
        "PHONE",
        "PASSWORD",
        "ADDRESS",
        "CREDIT_CARD",
        "DATE_OF_BIRTH",
        "ID_NUMBER"
    }


    sanitized_data = {}


    for pii_type, safe_value in data.items():

        # PII type must be recognized
        if pii_type not in allowed_pii_types:

            return jsonify(
                {
                    "success": False,

                    "message":
                        f"Unknown PII type: {pii_type}"
                }
            ), 400


        # Value must be a string
        if not isinstance(
            safe_value,
            str
        ):

            return jsonify(
                {
                    "success": False,

                    "message":
                        "Unsafe data rejected."
                }
            ), 400


        # ----------------------------------------------------
        # Expected sanitized representation
        # ----------------------------------------------------

        expected_value = (
            f"<{pii_type}>"
        )


        if safe_value != expected_value:

            print(
                "\n🚨 UNSAFE DATA REJECTED"
            )

            print(
                f"PII type: {pii_type}"
            )

            print(
                "Raw value was NOT stored."
            )


            return jsonify(
                {
                    "success": False,

                    "message":
                        "Unsafe data rejected. "
                        "Only sanitized values are accepted.",

                    "pii_received":
                        False
                }
            ), 400


        sanitized_data[
            pii_type
        ] = safe_value


    # ========================================================
    # STORE SANITIZED DATA
    # ========================================================

    timestamp = datetime.now().isoformat()


    connection = get_db_connection()


    try:

        for pii_type, safe_value in sanitized_data.items():

            connection.execute(
                """
                INSERT INTO privacy_events
                (
                    timestamp,
                    pii_type,
                    safe_value,
                    original_pii_received,
                    status
                )
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    timestamp,

                    pii_type,

                    safe_value,

                    0,

                    "PROTECTED"
                )
            )


        connection.commit()


    finally:

        connection.close()


    # ========================================================
    # SERVER LOG
    # ========================================================

    print()
    print(
        "========================================"
    )

    print(
        "🛡️ PRISM PRIVACY SERVER"
    )

    print(
        "========================================"
    )

    print(
        "Time:",
        timestamp
    )

    print()

    print(
        "Received SAFE data:"
    )


    for key, value in sanitized_data.items():

        print(
            f"  {key}: {value}"
        )


    print()

    print(
        "Original personal information:"
    )

    print(
        "  ❌ NOT RECEIVED"
    )

    print()

    print(
        "Database:"
    )

    print(
        "  ✅ Sanitized data stored"
    )

    print()

    print(
        "Status:"
    )

    print(
        "  🔒 PROTECTED"
    )

    print(
        "========================================"
    )

    print()


    # ========================================================
    # RESPONSE
    # ========================================================

    return jsonify(
        {
            "success": True,

            "message":
                "Sanitized data stored successfully.",

            "stored": True,

            "pii_received": False,

            "items_stored":
                len(sanitized_data)
        }
    )


# ============================================================
# AUDIT ENDPOINT
# ============================================================

@app.route(
    "/audit",
    methods=["GET"]
)
def audit():

    connection = get_db_connection()


    try:

        rows = connection.execute(
            """
            SELECT

                id,

                timestamp,

                pii_type,

                safe_value,

                original_pii_received,

                status

            FROM privacy_events

            ORDER BY id DESC
            """
        ).fetchall()


    finally:

        connection.close()


    events = []


    for row in rows:

        events.append(
            {
                "id":
                    row["id"],

                "timestamp":
                    row["timestamp"],

                "pii_type":
                    row["pii_type"],

                "safe_value":
                    row["safe_value"],

                "original_pii_received":
                    bool(
                        row[
                            "original_pii_received"
                        ]
                    ),

                "status":
                    row["status"]
            }
        )


    return jsonify(
        {
            "success": True,

            "count":
                len(events),

            "events":
                events
        }
    )


# ============================================================
# CLEAR AUDIT DATA
# ============================================================

@app.route(
    "/audit/clear",
    methods=["POST"]
)
def clear_audit():

    connection = get_db_connection()


    try:

        connection.execute(
            "DELETE FROM privacy_events"
        )

        connection.commit()


    finally:

        connection.close()


    return jsonify(
        {
            "success": True,

            "message":
                "Audit data cleared."
        }
    )


# ============================================================
# SERVER START
# ============================================================

if __name__ == "__main__":

    initialize_database()


    print()
    print(
        "========================================"
    )

    print(
        "        PRISM PRIVACY SERVER"
    )

    print(
        "========================================"
    )

    print(
        "Database : SQLite"
    )

    print(
        "Location :",
        DATABASE
    )

    print(
        "Server   : http://127.0.0.1:5000"
    )

    print(
        "Audit    : http://127.0.0.1:5000/audit"
    )

    print(
        "Mode     : Sanitized data only"
    )

    print(
        "========================================"
    )

    print()


    app.run(
        host="127.0.0.1",

        port=5000,

        debug=True
    )