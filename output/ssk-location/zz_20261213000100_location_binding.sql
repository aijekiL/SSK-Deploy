CREATE TABLE IF NOT EXISTS sm_locationbinding (
    TagId char(8) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    DeviceId char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
    CreateID char(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
    CreateDate datetime(6) NOT NULL,
    ModifyID char(36) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
    ModifyDate datetime(6) DEFAULT NULL,
    Deleted tinyint(1) NOT NULL DEFAULT 0,
    DeleteId char(36) CHARACTER SET ascii COLLATE ascii_general_ci DEFAULT NULL,
    DeleteDate datetime(6) DEFAULT NULL,
    PRIMARY KEY (TagId),
    UNIQUE KEY UX_Location_DeviceId (DeviceId),
    CONSTRAINT FK_Location_Device FOREIGN KEY (DeviceId) REFERENCES sm_deviceinfo (DeviceId) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
