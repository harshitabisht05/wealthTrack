'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    /**
     * Add altering commands here.
     *
     * Example:
     * await queryInterface.createTable('users', { id: Sequelize.INTEGER });
     */
    await queryInterface.createTable('investment_products', {
      id:{
              type: Sequelize.INTEGER,
              primaryKey: true,
              autoIncrement: true
          },
          code:{
              type:Sequelize.STRING,
              allowNull:false,
              unique:true,
              validate:{
                  isIn: [['MF', 'STOCK', 'FD', 'GOLD', 'NPS', 'INSURANCE']]
              }
          },
          name:{
              type:Sequelize.STRING,
              allowNull:false,
          },
          description:{
              type:Sequelize.STRING,
              allowNull:true
          },
          is_active:{
              type:Sequelize.BOOLEAN,
              default:true
          }
      });
  },

  async down (queryInterface, Sequelize) {
    /**
     * Add reverting commands here.
     *
     * Example:
     * await queryInterface.dropTable('users');
     */
    await queryInterface.dropTable('investment_products');
  }
};
