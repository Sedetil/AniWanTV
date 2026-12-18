// Badge role yang tampil di chat & komentar (sama dengan aplikasi).

/** Hanya role ini yang diberi badge; "user" atau role lain tidak ditampilkan. */
export const shownRole = (raw: string | null | undefined) => {
  const role = (raw ?? "").trim().toLowerCase();
  if (role === "super_admin") return "admin";
  return role === "admin" || role === "moderator" || role === "vip" ? role : "";
};

export const roleClass = (role: string) => {
  switch (role.toLowerCase()) {
    case "admin":
      return "bg-primary text-primary-foreground";
    case "moderator":
      return "bg-purple-600 text-white";
    case "vip":
      return "bg-yellow-400 text-black";
    default:
      return "bg-slate-600 text-white";
  }
};
