
export default {
  async afterCreate(event: any) {
    const { result } = event;
    const tenantName = result.name;

    try {
      // 1. Initialize roles for the tenant
      const fullCTX = strapi.requestContext.get();
      fullCTX.state.tenantId = tenantName;
      await (strapi as any).service('plugin::multitenancy.roles').createRolesIfNoneExist(tenantName);
      fullCTX.state.tenantId = undefined;

      // 2. Fetch the tenant with populated super_admin_user to get the IDs
      const tenant = await (strapi as any).db.query('plugin::multitenancy.tenant').findOne({
        where: { id: result.id },
        populate: ['super_admin_user']
      });

      if (tenant && tenant.super_admin_user && Array.isArray(tenant.super_admin_user)) {
        fullCTX.state.tenantId = tenantName;
        const superAdminRole = await (strapi as any).service('admin::role').getSuperAdmin();
        
        if (superAdminRole) {
          for (const user of tenant.super_admin_user) {
            const userId = user.id;
            fullCTX.state.bypassTenant = true;
            await (strapi as any).db.query('admin::user').update({
              where: { id: userId },
              data: {
                roles: {
                  connect: [superAdminRole.id]
                }
              }
            });
            fullCTX.state.bypassTenant = undefined;
            strapi.log.info(`Assigned superadmin role to user ${userId} for tenant ${tenantName}`);
          }
        }
        fullCTX.state.tenantId = undefined;
      }
    } catch (error) {
      strapi.log.error(`Failed to initialize tenant ${tenantName}: ${error.message}`);
    }
  },

  async afterUpdate(event: any) {
    const { result } = event;
    const tenantName = result.name;

    try {
      const fullCTX = strapi.requestContext.get();
      
      // 1. Ensure roles exist for the tenant
      fullCTX.state.tenantId = tenantName;
      await (strapi as any).service('plugin::multitenancy.roles').createRolesIfNoneExist(tenantName);
      fullCTX.state.tenantId = undefined;

      // 2. Fetch the tenant with populated super_admin_user to get the IDs
      const tenant = await (strapi as any).db.query('plugin::multitenancy.tenant').findOne({
        where: { id: result.id },
        populate: ['super_admin_user']
      });

      if (tenant && tenant.super_admin_user && Array.isArray(tenant.super_admin_user)) {
        fullCTX.state.tenantId = tenantName;
        const superAdminRole = await (strapi as any).service('admin::role').getSuperAdmin();
        
        if (superAdminRole) {
          // 3. Revoke role from users who are no longer in the list
          const newIds = tenant.super_admin_user.map((u: any) => u.id);
          
          // Find users who currently have the superadmin role in this tenant
          const currentSuperAdmins = await (strapi as any).db.query('admin::user').findMany({
            where: {
              tenant_id: tenantName,
              roles: { id: superAdminRole.id }
            }
          });

          for (const user of currentSuperAdmins) {
            if (!newIds.includes(user.id)) {
              fullCTX.state.bypassTenant = true;
              await (strapi as any).db.query('admin::user').update({
                where: { id: user.id },
                data: {
                  roles: {
                    disconnect: [superAdminRole.id]
                  }
                }
              });
              fullCTX.state.bypassTenant = undefined;
              strapi.log.info(`Revoked superadmin role from user ${user.id} for tenant ${tenantName}`);
            }
          }

          // 4. Assign role to current users in the list
          for (const user of tenant.super_admin_user) {
            const userId = user.id;
            fullCTX.state.bypassTenant = true;
            await (strapi as any).db.query('admin::user').update({
              where: { id: userId },
              data: {
                roles: {
                  connect: [superAdminRole.id]
                }
              }
            });
            fullCTX.state.bypassTenant = undefined;
            strapi.log.info(`Assigned superadmin role to user ${userId} for tenant ${tenantName}`);
          }
        }
        fullCTX.state.tenantId = undefined;
      }
    } catch (error) {
      strapi.log.error(`Failed to update tenant ${tenantName}: ${error.message}`);
    }
  }
};
