'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    /**
     * Add seed commands here.
     *
     * Example:
     * await queryInterface.bulkInsert('People', [{
     *   name: 'John Doe',
     *   isBetaMember: false
     * }], {});
    */
    const now = new Date();
    await queryInterface.bulkInsert('investment_products', [
      {
          code: 'MF',
          name: 'Mutual Funds',
          description: 'Professionally managed investment funds pooling money from multiple investors.',
          is_active: true,
          createdAt: now,
          updatedAt: now,
        },
        {
          code: 'STOCK',
          name: 'Stocks / Equities',
          description: 'Direct equity shares in publicly traded companies.',
          is_active: true,
          createdAt: now,
          updatedAt: now,
        },
        {
          code: 'FD',
          name: 'Fixed Deposit',
          description: 'Fixed-tenure deposits offering guaranteed returns.',
          is_active: true,
          createdAt: now,
          updatedAt: now,
        },
        {
          code: 'GOLD',
          name: 'Digital / Sovereign Gold',
          description: 'Investments in gold instruments and bullion.',
          is_active: true,
          createdAt: now,
          updatedAt: now,
        },
        {
          code: 'NPS',
          name: 'National Pension System',
          description: 'Long-term retirement savings scheme.',
          is_active: true,
          createdAt: now,
          updatedAt: now,
        },
        {
          code: 'INSURANCE',
          name: 'Insurance',
          description: 'Life and health protection policies.',
          is_active: true,
          createdAt: now,
          updatedAt: now,
        },
    ],{}
  );},

  async down (queryInterface, Sequelize) {
    /**
     * Add commands to revert seed here.
     *
     * Example:
     * await queryInterface.bulkDelete('People', null, {});
     */
    await queryInterface.bulkDelete('investment_products', null, {});
  }
};
