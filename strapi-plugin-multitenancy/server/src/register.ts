import type { Core } from '@strapi/strapi';

function injectMiddleware(route: any, pluginUUid: string) {
  if (typeof route.config === "undefined") {
    route.config = {};
  }
  if (typeof route.config.middlewares === "undefined") {
    route.config.middlewares = [pluginUUid];
  } else {
    route.config.middlewares.push(pluginUUid);
  }
}

function injectPolicy(route: any, pluginUUid: string) {
  if (typeof route.config === "undefined") {
    route.config = {};
  }
  if (typeof route.config.policies === "undefined") {
    route.config.policies = [pluginUUid];
  } else {
    route.config.policies.push(pluginUUid);
  }
}

const register = ({ strapi }: { strapi: Core.Strapi }) => {
  for (const indexedCT of Object.values(strapi.get('content-types').getAll())) {
    if (strapi.contentTypes[indexedCT.uid]) {
      strapi.contentTypes[indexedCT.uid].attributes["tenant_id"] = {
        type: "string",
        configurable: false,
        writable: false,
        visible: false,
      };
      // @ts-ignore __schema__ is not in the type definition
      strapi.contentTypes[indexedCT.uid].__schema__.attributes["tenant_id"] = {
        type: "string",
      };
    }
  }
  
  for (const indexedCT of Object.values(strapi.get('models').get())) {
    // @ts-ignore attributes is not in the type definition
    indexedCT.attributes["tenant_id"] = {
      type: "string",
      configurable: false,
      writable: false,
      visible: false,
    };
  }

  const adminRoutes = (strapi as any).admin?.routes?.admin?.routes;

  if (adminRoutes && Array.isArray(adminRoutes)) {
    const bypassRoutes = [
      "/users/me",
      "/users/me/permissions",
      "/information",
      "/init",
      "/i18n/locales"
    ];

    bypassRoutes.forEach(path => {
      const index = adminRoutes.findIndex((route: any) => 
        route.method === "GET" && route.path === path
      );
      if (index !== -1) {
        if (!adminRoutes[index].config) adminRoutes[index].config = {};
        adminRoutes[index].config.bypassTenant = true;
      }
    });

    const methods = ["DELETE", "GET", "PUT"];
    for (const method of methods) {
      const indexMethodApiToken = adminRoutes.findIndex(
        (route: any) =>
          route.method === method &&
          route.path === "/admin/login"
      );
      if (indexMethodApiToken > -1) {
        injectPolicy(
          adminRoutes[indexMethodApiToken],
          "plugin::multitenancy.isSameTenant"
        );
      }
    }

    const indexPostApiTokenRegenerate = adminRoutes.findIndex(
      (route: any) =>
        route.method === "POST" &&
        route.path === "/api-tokens/:id/regenerate"
    );
    if (indexPostApiTokenRegenerate > -1) {
      injectPolicy(
        adminRoutes[indexPostApiTokenRegenerate],
        "plugin::multitenancy.isSameTenant"
      );
    }

    const indexPostApiToken = adminRoutes.findIndex(
      (route: any) =>
        route.method === "POST" &&
        route.path === "/api-tokens"
    );
    if (indexPostApiToken > -1) {
      injectPolicy(
        adminRoutes[indexPostApiToken],
        "plugin::multitenancy.isSameTenant"
      );
    }
  }

  const SELECT_FIELDS = [
    "id",
    "name",
    "description",
    "lastUsedAt",
    "type",
    "lifespan",
    "expiresAt",
    "createdAt",
    "updatedAt",
  ];

  const POPULATE_FIELDS = ["permissions"];

  const flattenTokenPermissions = (token: any) => {
    if (!token) return token;
    return {
      ...token,
      permissions: Array.isArray(token.permissions)
        ? token.permissions.map((permission: any) => permission.action)
        : token.permissions,
    };
  };

  const adminApiTokenService = (strapi as any).admin?.services?.["api-token"];
  if (adminApiTokenService) {
    adminApiTokenService.list = async () => {
      const ctx = strapi.requestContext.get();
      const tokens = await strapi.db.query("admin::api-token").findMany({
        select: SELECT_FIELDS as any,
        populate: POPULATE_FIELDS as any,
        orderBy: { name: "ASC" },
        where: { tenant_id: ctx?.state?.auth?.credentials?.tenant_id },
      });

      if (!tokens) return tokens;
      return tokens.map((token: any) => flattenTokenPermissions(token));
    };
  }

  // Apply init-tenant-roles middleware to tenant creation

  const contentManagerCreateRoute = (strapi as any).plugins["content-manager"].routes.admin.routes.find((route: any) => route.method === "POST" && route.path === "/collection-types/:model");
  if(contentManagerCreateRoute) {
    injectMiddleware(contentManagerCreateRoute, "plugin::multitenancy.initTenantRoles");
  }
};

export default register;
