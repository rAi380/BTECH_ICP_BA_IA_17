const dns = require("dns");

dns.setServers(["8.8.8.8", "8.8.4.4"]);

console.log("Custom DNS servers configured for Node.js");