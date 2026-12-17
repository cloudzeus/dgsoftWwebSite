/** Who may see customers' documents. Other admins may not. */
export const isSuperAdmin = (user?: { email?: string | null; role?: string }) =>
  user?.role === "ADMIN" && (process.env.SUPER_ADMIN_EMAILS ?? "gkozyris@i4ria.com").toLowerCase().split(",").map((x) => x.trim()).includes((user.email ?? "-").toLowerCase());
