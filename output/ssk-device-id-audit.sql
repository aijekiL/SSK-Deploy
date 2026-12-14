-- 在 SSK 业务库中运行。仅查询，结果不含姓名、电话、身份证号或密码。
-- 文件编码 UTF-8。MySQL 8 命令行请使用 --default-character-set=utf8mb4。
-- 1. 有效台账中重复、空白或占位编号。按现有数据库排序规则比较。
SELECT TRIM(DeviceNumber) AS deviceNumber, COUNT(*) AS devices, GROUP_CONCAT(DeviceId) AS guids
FROM sm_deviceinfo WHERE Deleted = 0
GROUP BY TRIM(DeviceNumber)
HAVING COUNT(*) > 1 OR TRIM(DeviceNumber) IN ('', '未绑定') OR TRIM(DeviceNumber) IS NULL;

-- 2. 同一项目内已在场的多人共用编号。登记中的人员不计入。
SELECT ProjectId, TRIM(Device1) AS deviceNumber, COUNT(*) AS activeStaff
FROM sm_staffinfo
WHERE Deleted = 0 AND Status = 2 AND TRIM(Device1) NOT IN ('', '未绑定')
GROUP BY ProjectId, TRIM(Device1) HAVING COUNT(*) > 1;

-- 3. 跨项目同时在场，需核实现场是否允许共享同一设备。
SELECT TRIM(Device1) AS deviceNumber, COUNT(DISTINCT ProjectId) AS projects
FROM sm_staffinfo
WHERE Deleted = 0 AND Status = 2 AND TRIM(Device1) NOT IN ('', '未绑定')
GROUP BY TRIM(Device1) HAVING COUNT(DISTINCT ProjectId) > 1;

-- 4. 在场设备无法唯一匹配台账，或原始值存在空格、大小写等差异。
SELECT s.ProjectId, s.Device1, COUNT(d.DeviceId) AS matchedDevices,
       GROUP_CONCAT(d.DeviceNumber) AS numbersInRegister
FROM sm_staffinfo s LEFT JOIN sm_deviceinfo d
    ON d.Deleted = 0 AND TRIM(d.DeviceNumber) = TRIM(s.Device1)
WHERE s.Deleted = 0 AND s.Status = 2 AND TRIM(s.Device1) NOT IN ('', '未绑定')
GROUP BY s.ObjectId, s.ProjectId, s.Device1
HAVING COUNT(d.DeviceId) <> 1 OR MIN(CAST(d.DeviceNumber AS BINARY) = CAST(s.Device1 AS BINARY)) = 0;

-- 5. 一台设备的编号恰好为另一台设备的主键，混用 deviceId 参数时有歧义。
SELECT a.DeviceId AS guidByNumber, a.DeviceNumber, b.DeviceId AS guidById
FROM sm_deviceinfo a JOIN sm_deviceinfo b
    ON TRIM(a.DeviceNumber) = CONVERT(b.DeviceId USING utf8mb4) COLLATE utf8mb4_0900_ai_ci
WHERE a.Deleted = 0 AND b.Deleted = 0 AND a.DeviceId <> b.DeviceId;

-- 6. 在场记录和本次进出场日志不一致。核实是否中途换过安全帽，不直接回写历史。
SELECT s.ProjectId, s.Device1 AS currentNumber, l.Device1 AS loggedNumber, l.EnterTime
FROM sm_staffinfo s JOIN sm_staffinoutlog l ON l.StaffInfoId = s.ObjectId
WHERE s.Deleted = 0 AND l.Deleted = 0 AND s.Status = 2 AND l.ExitTime IS NULL
  AND NOT (NULLIF(NULLIF(TRIM(s.Device1), ''), '未绑定') <=> NULLIF(NULLIF(TRIM(l.Device1), ''), '未绑定'));

-- 7. 已关联但找不到有效设备的标签。未部署定位表时跳过这一条。
SELECT b.TagId, b.DeviceId
FROM sm_locationbinding b LEFT JOIN sm_deviceinfo d ON d.DeviceId = b.DeviceId AND d.Deleted = 0
WHERE b.Deleted = 0 AND b.DeviceId IS NOT NULL AND d.DeviceId IS NULL;
