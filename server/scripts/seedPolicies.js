const fs = require('fs');
const path = require('path');
const Policy = require('../models/Policy');

async function seedPolicies() {
  try {
    const count = await Policy.countDocuments();
    if (count > 0) {
      console.log(`Database already seeded with ${count} policies. Skipping seeding.`);
      return;
    }

    const filePath = path.join(__dirname, '../data/sample-policies.json');
    if (!fs.existsSync(filePath)) {
      console.warn(`Seeding file not found at ${filePath}. Skipping.`);
      return;
    }

    const rawData = fs.readFileSync(filePath, 'utf8');
    const parsedData = JSON.parse(rawData);
    
    if (!parsedData.policies || !Array.isArray(parsedData.policies)) {
      console.error('Invalid format in sample-policies.json: policies array is missing.');
      return;
    }

    // Format policies (remove ID if needed to let Mongo generate _id)
    const formattedPolicies = parsedData.policies.map(policy => {
      const { id, ...rest } = policy;
      return rest;
    });

    await Policy.insertMany(formattedPolicies);
    console.log(`Successfully seeded ${formattedPolicies.length} policies to MongoDB!`);
  } catch (error) {
    console.error('Error seeding policies:', error);
  }
}

module.exports = seedPolicies;
