import { ExecutionContext, ForbiddenException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { Role } from "@prisma/client";
import { PermissionsGuard } from "./permissions.guard";
import {
  PERMISSIONS_KEY,
  PERMISSIONS_MODE_KEY,
} from "../decorators/auth.decorator";

describe("PermissionsGuard", () => {
  let reflector: Reflector;
  let prisma: { user: { findUnique: jest.Mock } };
  let guard: PermissionsGuard;

  const createContext = (user?: any): ExecutionContext =>
    ({
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    reflector = {
      getAllAndOverride: jest.fn(),
    } as unknown as Reflector;
    prisma = {
      user: {
        findUnique: jest.fn(),
      },
    };
    guard = new PermissionsGuard(reflector, prisma as any);
  });

  it("allows request when no permissions metadata is set", async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(undefined);
    const result = await guard.canActivate(createContext({ id: "u1" }));
    expect(result).toBe(true);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it("allows Super Admin with wildcard '*' for any permission", async () => {
    (reflector.getAllAndOverride as jest.Mock).mockImplementation((key) => {
      if (key === PERMISSIONS_KEY) return ["orders:refund", "roles:manage"];
      if (key === PERMISSIONS_MODE_KEY) return "all";
      return undefined;
    });
    prisma.user.findUnique.mockResolvedValue({
      id: "admin-1",
      role: Role.ADMIN,
      status: "ACTIVE",
      adminRoleId: "role-super",
      adminRole: {
        id: "role-super",
        name: "Super Admin",
        slug: "super-admin",
        permissions: ["*"],
      },
    });

    const user: any = { id: "admin-1", role: Role.ADMIN };
    const result = await guard.canActivate(createContext(user));
    expect(result).toBe(true);
    expect(user.permissions).toEqual(["*"]);
  });

  it("allows legacy ADMIN without adminRoleId as Super Admin", async () => {
    (reflector.getAllAndOverride as jest.Mock).mockImplementation((key) => {
      if (key === PERMISSIONS_KEY) return ["settings:write"];
      return undefined;
    });
    prisma.user.findUnique.mockResolvedValue({
      id: "legacy-admin",
      role: Role.ADMIN,
      status: "ACTIVE",
      adminRoleId: null,
      adminRole: null,
    });

    const result = await guard.canActivate(
      createContext({ id: "legacy-admin", role: Role.ADMIN })
    );
    expect(result).toBe(true);
  });

  it("allows Customer Rep for granted read permission and blocks write/refund permission", async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: "rep-1",
      role: Role.ADMIN,
      status: "ACTIVE",
      adminRoleId: "role-rep",
      adminRole: {
        id: "role-rep",
        name: "Customer Rep (Read-Only)",
        slug: "customer-rep",
        permissions: ["overview:read", "orders:read", "users:read"],
      },
    });

    // Allowed: orders:read
    (reflector.getAllAndOverride as jest.Mock).mockImplementation((key) => {
      if (key === PERMISSIONS_KEY) return ["orders:read"];
      return undefined;
    });
    await expect(
      guard.canActivate(createContext({ id: "rep-1", role: Role.ADMIN }))
    ).resolves.toBe(true);

    // Blocked: orders:refund
    (reflector.getAllAndOverride as jest.Mock).mockImplementation((key) => {
      if (key === PERMISSIONS_KEY) return ["orders:refund"];
      return undefined;
    });
    await expect(
      guard.canActivate(createContext({ id: "rep-1", role: Role.ADMIN }))
    ).rejects.toThrow(ForbiddenException);
  });

  it("blocks suspended or demoted users immediately from live DB state", async () => {
    (reflector.getAllAndOverride as jest.Mock).mockImplementation((key) => {
      if (key === PERMISSIONS_KEY) return ["orders:read"];
      return undefined;
    });

    prisma.user.findUnique.mockResolvedValue({
      id: "demoted-1",
      role: Role.USER,
      status: "ACTIVE",
      adminRoleId: null,
      adminRole: null,
    });

    await expect(
      guard.canActivate(createContext({ id: "demoted-1", role: Role.ADMIN }))
    ).rejects.toThrow(ForbiddenException);
  });
});
