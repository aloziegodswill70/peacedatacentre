import "server-only";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";

export async function requirePlatformAdmin() {
  const user = await requireUser();

  if (user.platformRole !== "SUPER_ADMIN") {
    redirect("/unauthorized");
  }

  return user;
}

export async function requireOrganizationContext(slug: string) {
  if (!slug || typeof slug !== "string") {
    redirect("/unauthorized");
  }

  const user = await requireUser();

  const membership = user.memberships.find(
    (item) => item.organization.slug === slug,
  );

  if (!membership) {
    redirect("/unauthorized");
  }

  return {
    user,
    organization: membership.organization,
    membership,
  };
}
