'use strict';

module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(`
      ALTER TABLE Interviews
      MODIFY COLUMN summaryVersionId INT NULL
    `);
  },

  async down(queryInterface) {
    const [rows] = await queryInterface.sequelize.query(`
      SELECT COUNT(*) AS count
      FROM Interviews
      WHERE summaryVersionId IS NULL
    `);

    if (Number(rows[0].count) > 0) {
      throw new Error(
        'Cannot make summaryVersionId required while code interviews exist.'
      );
    }

    await queryInterface.sequelize.query(`
      ALTER TABLE Interviews
      MODIFY COLUMN summaryVersionId INT NOT NULL
    `);
  },
};