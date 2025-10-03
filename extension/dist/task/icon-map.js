"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getIconForType = getIconForType;
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
const ICONS = {
    azurerm_resource_group: {
        id: 'resource-group',
        title: 'Resource Group',
        emoji: '🗂️',
        file: 'resource-group.svg'
    },
    azurerm_virtual_network: {
        id: 'virtual-network',
        title: 'Virtual Network',
        emoji: '🕸️',
        file: 'virtual-network.svg'
    },
    azurerm_subnet: {
        id: 'subnet',
        title: 'Subnet',
        emoji: '📦',
        file: 'subnet.svg'
    },
    azurerm_network_security_group: {
        id: 'nsg',
        title: 'Network Security Group',
        emoji: '🛡️',
        file: 'nsg.svg'
    },
    azurerm_network_interface: {
        id: 'nic',
        title: 'Network Interface',
        emoji: '🔌',
        file: 'nic.svg'
    },
    azurerm_linux_virtual_machine: {
        id: 'vm',
        title: 'Linux VM',
        emoji: '💻',
        file: 'vm.svg'
    },
    azurerm_windows_virtual_machine: {
        id: 'vm',
        title: 'Windows VM',
        emoji: '💻',
        file: 'vm.svg'
    },
    azurerm_storage_account: {
        id: 'storage',
        title: 'Storage Account',
        emoji: '🗄️',
        file: 'storage.svg'
    },
    azurerm_key_vault: {
        id: 'keyvault',
        title: 'Key Vault',
        emoji: '🔐',
        file: 'keyvault.svg'
    },
    azurerm_app_service: {
        id: 'appservice',
        title: 'App Service',
        emoji: '🧩',
        file: 'appservice.svg'
    },
    azurerm_app_service_plan: {
        id: 'appservice-plan',
        title: 'App Service Plan',
        emoji: '🧱',
        file: 'appservice-plan.svg'
    },
    azurerm_function_app: {
        id: 'function',
        title: 'Function App',
        emoji: '⚡',
        file: 'function.svg'
    },
    azurerm_api_management: {
        id: 'apim',
        title: 'API Management',
        emoji: '🧭',
        file: 'apim.svg'
    },
    azurerm_frontdoor: {
        id: 'frontdoor',
        title: 'Front Door',
        emoji: '🚪',
        file: 'frontdoor.svg'
    },
    azurerm_application_gateway: {
        id: 'appgw',
        title: 'Application Gateway',
        emoji: '🌉',
        file: 'appgw.svg'
    },
    azurerm_load_balancer: {
        id: 'lb',
        title: 'Load Balancer',
        emoji: '⚖️',
        file: 'loadbalancer.svg'
    },
    azurerm_public_ip: {
        id: 'publicip',
        title: 'Public IP',
        emoji: '📡',
        file: 'public-ip.svg'
    },
    azurerm_private_endpoint: {
        id: 'private-endpoint',
        title: 'Private Endpoint',
        emoji: '🔒',
        file: 'private-endpoint.svg'
    },
    azurerm_log_analytics_workspace: {
        id: 'log-analytics',
        title: 'Log Analytics',
        emoji: '📈',
        file: 'log-analytics.svg'
    },
    azurerm_eventhub_namespace: {
        id: 'eventhub',
        title: 'Event Hub Namespace',
        emoji: '🎛️',
        file: 'eventhub.svg'
    },
    azurerm_eventhub: {
        id: 'eventhub',
        title: 'Event Hub',
        emoji: '🎛️',
        file: 'eventhub.svg'
    },
    azurerm_servicebus_namespace: {
        id: 'servicebus',
        title: 'Service Bus Namespace',
        emoji: '🚌',
        file: 'servicebus.svg'
    },
    azurerm_kubernetes_cluster: {
        id: 'aks',
        title: 'AKS Cluster',
        emoji: '☸️',
        file: 'aks.svg'
    },
    azurerm_container_registry: {
        id: 'acr',
        title: 'Container Registry',
        emoji: '📦',
        file: 'acr.svg'
    },
    azurerm_redis_cache: {
        id: 'redis',
        title: 'Redis Cache',
        emoji: '🧠',
        file: 'redis.svg'
    },
    azurerm_sql_server: {
        id: 'sql',
        title: 'SQL Server',
        emoji: '🛢️',
        file: 'sql.svg'
    },
    azurerm_cosmosdb_account: {
        id: 'cosmos',
        title: 'Cosmos DB',
        emoji: '🪐',
        file: 'cosmos.svg'
    }
};
const cache = new Map();
function getIconForType(type) {
    const normalized = type.toLowerCase();
    const match = ICONS[normalized];
    if (!match) {
        return {
            iconKey: 'default',
            emoji: '📘',
            title: normalized
        };
    }
    if (!cache.has(match.file)) {
        try {
            const svgPath = (0, node_path_1.join)(__dirname, '..', 'icons', 'azure', match.file);
            const svg = (0, node_fs_1.readFileSync)(svgPath);
            cache.set(match.file, svg.toString('base64'));
        }
        catch (err) {
            cache.set(match.file, '');
        }
    }
    const encoded = cache.get(match.file) || '';
    return {
        iconKey: match.id,
        base64: encoded || undefined,
        emoji: match.emoji,
        title: match.title
    };
}
//# sourceMappingURL=icon-map.js.map