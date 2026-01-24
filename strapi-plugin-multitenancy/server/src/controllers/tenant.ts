import type { Core } from '@strapi/strapi';

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  async find(ctx: any) {
    const contentType = strapi.contentType("plugin::multitenancy.tenant");

    // Using strapi.documents (Document Service) as requested
    const entities = await strapi.documents(contentType.uid).findMany();

    return strapi.contentAPI.sanitize.output(entities, contentType, { auth: ctx.state.auth });
  },

  async change(ctx: any) {
    if (ctx.request.body.tenant === undefined) return;
    await (strapi
      .service("plugin::multitenancy.selectTenant") as any)
      .set(ctx.state.user, ctx.request.body.tenant);
    ctx.response.status = 200;
  },
  async current(ctx: any) {
    const tenant = (strapi
      .service("plugin::multitenancy.selectTenant") as any)
      .get(ctx.state.user);

    return { tenant: tenant };
  },
  async me(ctx: any) {
    const contentType = strapi.contentType("plugin::multitenancy.tenant");
    const entities = await strapi.db.query(contentType.uid).findMany({
      fields: ["name"],
      where: {
        admin_users: { id: ctx.state.user.id },
      },
    } as any);
    
    const output = await strapi.contentAPI.sanitize.output(
      entities,
      contentType,
      { auth: ctx.state.auth }
    );
    
    if (ctx.state.user.roles.findIndex((role: any) => role.id === 1) !== -1) {
      (output as any[]).push({ name: "main" });
    }

    return output;
  },
});
