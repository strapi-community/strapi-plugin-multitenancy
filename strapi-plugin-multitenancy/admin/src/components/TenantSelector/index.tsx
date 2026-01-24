/**
 *
 * TenantSelector
 *
 */

import React, { useState, useEffect } from "react";
import { SingleSelectOption, SingleSelect } from "@strapi/design-system";
import { useFetchClient } from "@strapi/strapi/admin";

interface Tenant {
    name: string;
}

const TenantSelector = () => {
    const { get, post } = useFetchClient();
    const [value, setValue] = useState<string>();
    const [tenants, setTenants] = useState<Tenant[]>([]);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const { data: myTenants } = await get("/multitenancy/tenants/me");
                setTenants(myTenants);
                const { data: currentServer } = await get("/multitenancy/current-tenant");
                setValue(currentServer.tenant);
            } catch (e) {
                console.error("Failed to fetch tenants", e);
            }
        };
        fetchData();
    }, []);

    const onChange = async (value: string) => {
        setValue(value);
        try {
            await post("/multitenancy/current-tenant", { tenant: value });
            window.location.reload();
        } catch (e) {
            console.error("Failed to set tenant", e);
        }
    };

    return (
        <SingleSelect onClear={() => { }} value={value} onChange={onChange}>
            {tenants.map((info) => (
                <SingleSelectOption key={info.name} value={info.name}>{info.name}</SingleSelectOption>
            ))}
        </SingleSelect>
    );
};

export default TenantSelector;
