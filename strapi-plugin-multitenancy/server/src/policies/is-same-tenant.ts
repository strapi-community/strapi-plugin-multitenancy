import type { Core } from '@strapi/strapi';

export default async (ctx: any, config: any, { strapi }: { strapi: Core.Strapi }) => {
  const result = await strapi.db.query("admin::api-token").findMany({
    select: [],
    where: {
      tenant_id: ctx.state.auth.credentials.tenant_id,
      id: ctx.request.params.id,
    },
  } as any);
  
  if (result.length !== 0) {
    return true;
  }

  return false;
};
