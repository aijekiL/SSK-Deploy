using System;
using System.Globalization;
using System.Net;
using System.Net.Sockets;
using System.Text;

internal static class LocV01
{
    private static readonly string[] Types = { "UWB", "GNSS", "BLE" };

    private static bool PrintPosition(byte[] packet)
    {
        if (packet.Length != 46 || Encoding.ASCII.GetString(packet, 0, 4) != "LOCL" ||
            BitConverter.ToUInt16(packet, 4) != 42 || packet[6] != 1 || packet[7] >= Types.Length)
        {
            Console.Error.WriteLine("收到 {0} 字节，请核对二进制定位坐标协议 0.1。", packet.Length);
            return false;
        }

        // Little-endian packed BCD, including leading zeros.
        string tag = BitConverter.ToUInt32(packet, 10).ToString("X8");
        foreach (char digit in tag)
        {
            if (digit > '9')
            {
                Console.Error.WriteLine("标签 ID 含无效 BCD 数字。");
                return false;
            }
        }
        if (packet[41] != 0)
        {
            Console.Error.WriteLine("标签 {0} 定位失败，错误码 {1}", tag, packet[41]);
            return false;
        }
        double[] xyz = new double[3];
        for (int i = 0; i < xyz.Length; i++)
        {
            xyz[i] = BitConverter.ToDouble(packet, 14 + 8 * i);
            if (double.IsNaN(xyz[i]) || double.IsInfinity(xyz[i]))
            {
                Console.Error.WriteLine("标签 {0} 坐标无效。", tag);
                return false;
            }
        }
        Console.WriteLine(string.Format(CultureInfo.InvariantCulture,
            "{0:HH:mm:ss.fff}  ID={1}  {2}  Floor={3}  X={4:F2}  Y={5:F2}  Z={6:F2} cm",
            DateTime.Now, tag, Types[packet[7]], BitConverter.ToUInt16(packet, 8), xyz[0], xyz[1], xyz[2]));
        return true;
    }

    private static int Main(string[] args)
    {
        bool demo = args.Length == 1 && args[0] == "--demo";
        int port = 40001;
        if (!demo && args.Length > 0 && (args.Length != 2 || args[0] != "--port" ||
            !int.TryParse(args[1], out port) || port < 1 || port > 65535))
        {
            Console.Error.WriteLine("loc_v01.exe [--demo | --port 40001]");
            return 2;
        }
        try
        {
            using (var udp = new UdpClient(AddressFamily.InterNetwork))
            {
                udp.ExclusiveAddressUse = true;
                udp.Client.Bind(new IPEndPoint(IPAddress.Loopback, demo ? 0 : port));
                if (demo)
                {
                    Console.WriteLine("DEMO  协议示例 1，本机回环测试");
                    udp.Client.ReceiveTimeout = 3000;
                    byte[] sample = {
                        0x4C,0x4F,0x43,0x4C,0x2A,0,1,0,1,0,0x21,0x60,0x82,0x60,
                        0x68,0,0x61,0x76,0xD5,0xAF,0x84,0x40,0xAA,0xFD,0xFF,0x0F,0xC4,0x6E,0x6E,0x40,
                        0,0,0,0,0,0xC0,0x62,0x40,3,0,0,0,0,0,0,0
                    };
                    using (var sender = new UdpClient(AddressFamily.InterNetwork))
                        sender.Send(sample, sample.Length, (IPEndPoint)udp.Client.LocalEndPoint);
                }
                else
                    Console.WriteLine("监听 UDP {0}，等待定位数据，按 Ctrl+C 停止。", udp.Client.LocalEndPoint);

                var source = new IPEndPoint(IPAddress.Any, 0);
                while (true)
                {
                    bool valid = PrintPosition(udp.Receive(ref source));
                    if (demo) return valid ? 0 : 1;
                }
            }
        }
        catch (SocketException ex)
        {
            Console.Error.WriteLine("UDP 错误 {0}，{1}", ex.ErrorCode, ex.Message);
            if (ex.SocketErrorCode == SocketError.AddressAlreadyInUse || ex.SocketErrorCode == SocketError.AccessDenied)
                Console.Error.WriteLine("请检查 Docker 或其他程序是否占用了 UDP {0}。", port);
            return 1;
        }
    }
}
