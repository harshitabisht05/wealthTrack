'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('users', 'pan_no', {
      type: Sequelize.STRING(10),
      allowNull: true,
      unique: true,
    });

    await queryInterface.addColumn('investments', 'pan_no', {
      type: Sequelize.STRING(10),
      allowNull: true,
    })
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('investments', 'pan_no');
    await queryInterface.removeColumn('users', 'pan_no');
  }
};
