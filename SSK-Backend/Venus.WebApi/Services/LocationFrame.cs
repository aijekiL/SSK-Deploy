using System.Buffers.Binary;
using System.Globalization;

namespace Venus.WebApi.Services;

public sealed record LocationFrame(string TagId, string Type, ushort Floor, double X, double Y, double Z,
    DateTimeOffset ReceivedAt)
{
    public string Unit => "cm";

    public static bool ValidTag(string? id) => id is { Length: 8 } && id.All(char.IsAsciiDigit);

    // ULoc 0.1 每帧 46 字节，长度字段不包含 LOCL 帧头。
    public static LocationFrame? Parse(ReadOnlySpan<byte> frame)
    {
        if (frame.Length != 46 || !frame[..4].SequenceEqual("LOCL"u8) ||
            BinaryPrimitives.ReadUInt16LittleEndian(frame[4..]) != 42 || frame[41] != 0)
            return null;

        var type = BinaryPrimitives.ReadUInt16LittleEndian(frame[6..]) switch
        {
            0x0001 => "UWB",
            0x0101 => "GNSS",
            0x0201 => "BLE",
            _ => null
        };
        // 小端 BCD 不能作为十进制整数转换，必须保留前导零。
        var tag = BinaryPrimitives.ReadUInt32LittleEndian(frame[10..]).ToString("X8", CultureInfo.InvariantCulture);
        var x = BinaryPrimitives.ReadDoubleLittleEndian(frame[14..]);
        var y = BinaryPrimitives.ReadDoubleLittleEndian(frame[22..]);
        var z = BinaryPrimitives.ReadDoubleLittleEndian(frame[30..]);
        if (type == null || !ValidTag(tag) || !double.IsFinite(x) || !double.IsFinite(y) || !double.IsFinite(z))
            return null;

        return new(tag, type, BinaryPrimitives.ReadUInt16LittleEndian(frame[8..]), x, y, z, DateTimeOffset.UtcNow);
    }
}
