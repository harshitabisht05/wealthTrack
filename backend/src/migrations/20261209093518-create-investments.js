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
    await queryInterface.createTable('investments', {
          id:{
              type: Sequelize.INTEGER,
              primaryKey: true,
              autoIncrement: true
          },
          investment_name:{
              type: Sequelize.STRING,
              allowNull:false
          },
          invested_amount:{
              type:Sequelize.DECIMAL(15,2),
              allowNull:false,
              validate:{
                  min:0
              }
         },
         current_value:{
              type:Sequelize.DECIMAL(15,2),
              allowNull:false,
              validate:{
                  min:0
              },
         },
         investment_date:{
              type :Sequelize.DATEONLY,
              allowNull: false
         },
         maturity_date:{
              type:Sequelize.DATEONLY,
              allowNull:false
         },
         details: {
              type: Sequelize.JSONB,
              allowNull: true
          },
          notes: {
              type: Sequelize.STRING(500),
              allowNull: true
          }
      },
      {
          timestamps:true,
          paranoid:true
      });
  },

  async down (queryInterface, Sequelize) {
    /**
     * Add reverting commands here.
     *
     * Example:
     * await queryInterface.dropTable('users');
     */
    await queryInterface.dropTable('investments');
  }
};
