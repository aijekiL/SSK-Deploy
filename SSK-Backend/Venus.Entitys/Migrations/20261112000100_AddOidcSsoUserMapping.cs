using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Venus.Entitys.Migrations
{
    [Migration("20261112000100_AddOidcSsoUserMapping")]
    public partial class AddBSystemSsoUserMapping : Migration
    {
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "SsoIssuer",
                table: "sys_user",
                type: "varchar(255)",
                maxLength: 255,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<string>(
                name: "SsoSubject",
                table: "sys_user",
                type: "varchar(255)",
                maxLength: 255,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.CreateIndex(
                name: "IX_sys_user_SsoIssuer_SsoSubject",
                table: "sys_user",
                columns: new[] { "SsoIssuer", "SsoSubject" },
                unique: true);
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_sys_user_SsoIssuer_SsoSubject",
                table: "sys_user");

            migrationBuilder.DropColumn(
                name: "SsoIssuer",
                table: "sys_user");

            migrationBuilder.DropColumn(
                name: "SsoSubject",
                table: "sys_user");
        }
    }
}
