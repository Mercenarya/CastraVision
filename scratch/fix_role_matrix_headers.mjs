import fs from 'fs';
import path from 'path';

const file = path.resolve('CastraView/src/company-admin/screens/RoleManagementScreen.jsx');
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
  'ACTION / CAPABILITY',
  "{t('marketingManager.roles.colCapability')}"
);

content = content.replace(
  'MARKETING MANAGER\n                </th>',
  "{t('marketingManager.roles.colManager')}\n                </th>"
);

content = content.replace(
  'LEADER\n                </th>',
  "{t('marketingManager.roles.colLeader')}\n                </th>"
);

content = content.replace(
  'EMPLOYEE\n                </th>',
  "{t('marketingManager.roles.colEmployee')}\n                </th>"
);

fs.writeFileSync(file, content, 'utf8');
console.log('Fixed RoleManagementScreen.jsx headers!');
