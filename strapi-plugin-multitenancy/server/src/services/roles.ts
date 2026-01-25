import type { Core } from '@strapi/strapi';

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  async createRolesIfNoneExist(tenantId: string | number) {
    strapi.log.info(`Initializing roles for tenant: ${tenantId}`);
    try {
      // The admin::role service is part of the Strapi admin package
      // createRolesIfNoneExist is a method that ensures super_admin, editor, and author roles exist
      await strapi.service('admin::role').createRolesIfNoneExist();
      strapi.log.info(`Successfully initialized roles for tenant: ${tenantId}`);
    } catch (error) {
      strapi.log.error(`Failed to initialize roles for tenant ${tenantId}: ${error.message}`);
      throw error;
    }
  },
});
