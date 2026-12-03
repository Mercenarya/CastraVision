"""clamd INSTREAM transport. Never expose the daemon to an untrusted network."""

import datetime as dt
import socket
import struct


def _receive(connection):
    result = bytearray()
    while len(result) < 4096:
        chunk = connection.recv(4096 - len(result))
        if not chunk:
            break
        result.extend(chunk)
        if b"\x00" in chunk or b"\n" in chunk:
            break
    return result.decode("utf-8", errors="replace").strip("\x00\r\n")


def scan(data, host="clam", port=3310):
    with socket.create_connection((host, port), timeout=30) as connection:
        connection.sendall(b"zVERSION\x00")
        version = _receive(connection)
    try:
        signature_time = dt.datetime.strptime(
            version.rsplit("/", 1)[1], "%a %b %d %H:%M:%S %Y"
        ).replace(tzinfo=dt.UTC)
        age = (dt.datetime.now(dt.UTC) - signature_time).total_seconds()
        if not -300 <= age <= 48 * 3600:
            raise ValueError("SIGNATURE_STALE")
    except (IndexError, ValueError) as exc:
        raise ValueError("SIGNATURE_STALE_OR_UNKNOWN") from exc
    with socket.create_connection((host, port), timeout=30) as connection:
        connection.sendall(b"zINSTREAM\x00")
        for offset in range(0, len(data), 65536):
            chunk = data[offset : offset + 65536]
            connection.sendall(struct.pack("!I", len(chunk)) + chunk)
        connection.sendall(struct.pack("!I", 0))
        result = _receive(connection)
    if result.endswith("FOUND"):
        return {"clean": False, "version": version}
    if result != "stream: OK":
        raise ValueError("MALWARE_SCAN_INCOMPLETE")
    return {"clean": True, "version": version}
