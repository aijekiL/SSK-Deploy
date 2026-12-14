-- B 系统免登录用户映射。启用 SSO 前在已有部署执行一次。
ALTER TABLE sys_user
  ADD COLUMN SsoIssuer VARCHAR(255) NULL,
  ADD COLUMN SsoSubject VARCHAR(255) NULL,
  ADD UNIQUE INDEX IX_sys_user_SsoIssuer_SsoSubject (SsoIssuer, SsoSubject);
