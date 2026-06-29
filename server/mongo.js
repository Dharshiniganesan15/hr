const mongoose = require('mongoose');
const dns = require('dns');

// Use public DNS servers to resolve MongoDB SRV records in case local DNS blocks them
try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (dnsErr) {
  console.warn('DNS server configuration warning:', dnsErr.message);
}

async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.warn('MONGODB_URI not set in .env, skipping MongoDB connection.');
    return;
  }

  try {
    await mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true });
    console.log('MongoDB connected successfully');
    
    // Seed policies from JSON if not already present
    const seedPolicies = require('./scripts/seedPolicies');
    await seedPolicies();
  } catch (err) {
    console.error('MongoDB connection error:', err.message);
    console.warn('Proceeding without MongoDB. Some features requiring MongoDB may not function.');
  }
}

module.exports = connectDB;
