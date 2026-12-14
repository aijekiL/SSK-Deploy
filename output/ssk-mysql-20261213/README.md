# 指挥箱 MySQL 脚本 2026-12-13

适配 MySQL 8.0，项目部署使用 lower_case_table_names=1。请用 UTF-8 导入，遇错停止，不要使用 --force。新装和升级二选一。请勿将整个包作为 Docker 初始化目录挂载。

## 已有指挥箱

1. 先执行 check.sql。只查询元数据，使用对两个库有读取权限的账号。
2. 查看最后一组结果的 uwb_status。OK 表示 UWB 表关键结构已就绪，无需重复升级。INSTALL_UWB 表示缺少定位表，UPGRADE_UWB 表示旧版级联外键。CHECK_BASE 或 CHECK_SCHEMA 表示需要先核对基础库或自定义表结构，暂停导入。
3. 仅在 INSTALL_UWB 或 UPGRADE_UWB 时，备份 aqjc_manage_system，暂停定位写入，执行 upgrade/ssk-uwb-20261213.sql。适用于项目标准的 sm_deviceinfo 和旧版定位表，升级后应返回 YES 和 SET NULL。再执行 check.sql，确认 uwb_status 为 OK。
4. 如果 project_roles 或 employee_device_fields 返回 CHECK，需单独核对旧版基础库。增量脚本只更新 UWB，不补其他历史版本字段。

## 全新安装

仅在 aqjc_manage_system 和 ry-zhdj 均为空库或尚未创建时使用 new-install/ssk-full-20261213.sql。脚本允许 Docker 提前创建空库，已有业务表时不可重复导入。

使用项目 Docker Compose 部署时，mysql-initdb-v2 目录只放这一份完整 SQL。MySQL 仅在首次初始化空数据目录时自动执行它。已有系统请保留 db-data/mysql，按上面的升级说明处理。

完成后运行 check.sql。管理库 13 张表，安全帽库 35 张表。新装已包含 UWB，无需升级脚本。

新装版基于 mysql-initdb-v2 中的 aqjc_manage_20261202.sql、ry_zhdj_20260911.sql 和 12 月 13 日两条 UWB 脚本。保留原管理员账号和迁移记录，补记已经具备的工程角色字段迁移。去除删表语句、示例工程、预置报警器和测试安全帽，使用会话时区 +08:00。首次登录后请修改管理员密码并登记现场工程和设备。请限制包含管理员初始化信息的脚本的分发范围。

本包不含现场业务数据。设备台账与工器具登记仍分表。未增加“仅允许安全帽绑定标签”等尚未实施的业务规则。
