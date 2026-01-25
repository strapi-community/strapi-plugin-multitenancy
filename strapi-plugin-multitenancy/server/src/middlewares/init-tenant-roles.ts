import type { Core } from '@strapi/strapi';

export default (config: any, { strapi }: { strapi: Core.Strapi }) => {
  return async (ctx: any, next: () => Promise<void>) => {
    await next();
    if(ctx.url !== '/content-manager/collection-types/plugin::multitenancy.tenant?' && ctx.method !== "POST") {
        return
    }
    const name = ctx.body.data.name
      try {
        const fullCTX = strapi.requestContext.get();
        fullCTX.state.tenantId = name;
        console.log( fullCTX.state.tenantId)
        await strapi.services["admin::role"].createRolesIfNoneExist();
        fullCTX.state.tenantId = undefined;
        strapi.log.info(`Middleware initialized roles for tenant ${name}`);
      } catch (error) {
        strapi.log.error(`Middleware failed to initialize roles for tenant ${name}: ${error.message}`);
      }
    }
};
