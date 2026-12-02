import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { Role } from "@prisma/client";
import {
  hasAdminPermission,
  SUPER_ADMIN_WILDCARD,
  type AdminPermission,
} from "../permissions/admin-permissions";
import { PrismaService } from "@/infra/prisma/prisma.service";
import {
  PERMISSIONS_KEY,
  PERMISSIONS_MODE_KEY,
  type RequestUser,
} from "../decorators/auth.decorator";

export function resolveEffectiveAdminPermissions(
  role: Role,
  adminRole?: { permissions: string[] } | null
): string[] {
  if (role !== Role.ADMIN) {
    return [];
  }
  if (adminRole) {
    return adminRole.permissions ?? [];
  }
  // Backward compatibility: legacy ADMIN accounts without an explicit adminRoleId
  // retain full Super Admin permissions so existing admins are never locked out.
  return [SUPER_ADMIN_WILDCARD];
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<AdminPermission[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()]
    );

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const mode =
      this.reflector.getAllAndOverride<"all" | "any">(PERMISSIONS_MODE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? "all";

    const request = context.switchToHttp().getRequest<{ user?: RequestUser }>();
    const user = request.user;
    if (!user) {
      throw new ForbiddenException("Access denied: unauthenticated");
    }

    // Resolve live role & permissions from DB so revocations take effect immediately.
    const dbUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        role: true,
        status: true,
        adminRoleId: true,
        adminRole: {
          select: {
            id: true,
            name: true,
            slug: true,
            permissions: true,
          },
        },
      },
    });

    if (!dbUser || dbUser.status !== "ACTIVE" || dbUser.role !== Role.ADMIN) {
      throw new ForbiddenException("Access denied: active admin privileges required");
    }

    const effectivePermissions = resolveEffectiveAdminPermissions(
      dbUser.role,
      dbUser.adminRole
    );

    user.role = dbUser.role;
    user.adminRoleId = dbUser.adminRoleId;
    user.permissions = effectivePermissions;

    const allowed = hasAdminPermission(
      effectivePermissions,
      requiredPermissions,
      mode
    );

    if (!allowed) {
      throw new ForbiddenException(
        `Access denied: missing required permission [${requiredPermissions.join(", ")}]`
      );
    }

    return true;
  }
}
