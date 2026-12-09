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
    await queryInterface.createTable('transactions', {
       id:{
              type: Sequelize.INTEGER,
              primaryKey: true,
              autoIncrement: true
          },
          transaction_type:{
              type:Sequelize.ENUM('INVEST','WITHDRAW'),
              allowNull: false
          },
          amount:{
              type:Sequelize.DECIMAL(15,2),
              allowNull:false,
              validate:{
                  min:1
              }
          },
          transaction_date:{
              type :Sequelize.DATEONLY,
              allowNull: false
          },
          remarks:{
              type: Sequelize.STRING(500),
              allowNull: true
          }},
      {
          timestamp:true
      });
  },

  async down (queryInterface, Sequelize) {
    /**
     * Add reverting commands here.
     *
     * Example:
     * await queryInterface.dropTable('users');
     */
    await queryInterface.dropTable('transactions');
  }
};
