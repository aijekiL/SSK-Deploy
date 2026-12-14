"""ULoc V2 二进制定位坐标 0.1，标准输出每行一条有效定位。"""

import argparse
import json
import math
import socket
import struct
import sys


# 协议 2.1.1，跳过标签属性、状态和末尾保留字段。
FRAME = struct.Struct("<4sHHH4sddd3xB4x")
TYPES = {0x0001: "UWB", 0x0101: "GNSS", 0x0201: "BLE"}
SAMPLE = bytes.fromhex(
    "4C 4F 43 4C 2A 00 01 00 01 00 21 60 82 60 68 00 61 76 D5 AF 84 40 AA FD FF 0F C4 "
    "6E 6E 40 00 00 00 00 00 C0 62 40 03 00 00 00 00 00 00 00"
)


def decode(frame):
    if len(frame) != FRAME.size:
        raise ValueError(f"需要 46 字节，实际收到 {len(frame)} 字节")
    header, size, kind, floor, bcd, x, y, z, result = FRAME.unpack(frame)
    if header != b"LOCL" or size != FRAME.size - 4 or kind not in TYPES:
        raise ValueError("帧头、长度或类型不符合二进制定位坐标 0.1")
    tag = bcd[::-1].hex()
    if not tag.isdecimal():
        raise ValueError("标签 ID 含无效 BCD 数字")
    if result:
        raise ValueError(f"标签 {tag} 定位失败，错误码 {result}")
    if not all(map(math.isfinite, (x, y, z))):
        raise ValueError(f"标签 {tag} 坐标无效")
    return dict(tag_id=tag, floor=floor, type=TYPES[kind],
                x_cm=round(x, 2), y_cm=round(y, 2), z_cm=round(z, 2))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bind", default="0.0.0.0", help="本机监听 IPv4 地址")
    parser.add_argument("--port", type=int, default=40001, help="本机 UDP 端口")
    parser.add_argument("--demo", action="store_true", help="用协议示例 1 做本机回环测试后退出")
    args = parser.parse_args()
    if not 1 <= args.port <= 65535:
        parser.error("端口范围为 1 到 65535")
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as udp:
        udp.bind(("127.0.0.1", 0) if args.demo else (args.bind, args.port))
        if args.demo:
            udp.settimeout(3)
            print("本机回环测试，使用协议示例 1", file=sys.stderr)
            with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sender:
                sender.sendto(SAMPLE, udp.getsockname())
        else:
            print(f"监听 UDP {args.bind}:{args.port}，按 Ctrl+C 停止", file=sys.stderr)
            udp.settimeout(1)
        while True:
            try:
                data, source = udp.recvfrom(65535)
            except socket.timeout:
                if args.demo:
                    raise
                continue
            try:
                position = decode(data)
            except ValueError as error:
                if args.demo:
                    raise
                print(f"{source[0]}:{source[1]} {error}", file=sys.stderr)
                continue
            print(json.dumps(position), flush=True)
            if args.demo:
                return


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
    except OSError as error:
        sys.exit(f"UDP 接收异常 {error}")
