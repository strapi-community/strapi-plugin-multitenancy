import type { Core } from '@strapi/strapi';

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  get(user: any) {
    if (user.tenant_id === null) {
      return "main";
    }
    return user.tenant_id;
  },

  async set(user: any, tenant: string | null) {
    if (tenant === "main") {
      tenant = null;
    }
    await strapi.db.query("admin::user").update({
      where: { id: user.id },
      data: {
        tenant_id: tenant,
      },
    });
  },
});
