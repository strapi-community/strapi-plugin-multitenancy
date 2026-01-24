import type { Core } from '@strapi/strapi';

export default (config: any, { strapi }: { strapi: Core.Strapi }) => {
  return async (ctx: any, next: () => Promise<void>) => {
    await next();
    if (ctx.response.body?.data?.id !== undefined) {
      await strapi.db.query("admin::api-token").update({
        where: { id: ctx.response.body.data.id },
        data: {
          tenant_id: ctx.state.auth.credentials.tenant_id,
        },
      });
    }
  };
};
