'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn(
      'Interviews',
      'repositorySnapshotId',
      {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'RepositorySnapshots',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      }
    );

    await queryInterface.changeColumn(
      'Interviews',
      'summaryVersionId',
      {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'SummaryVersions',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      }
    );

    await queryInterface.changeColumn(
      'Interviews',
      'summaryContent',
      {
        type: Sequelize.TEXT,
        allowNull: true,
      }
    );
  },

  async down(queryInterface, Sequelize) {
    // Reverting would require every interview to have a summary again.
    const [rows] = await queryInterface.sequelize.query(`
      SELECT COUNT(*) AS count
      FROM Interviews
      WHERE repositorySnapshotId IS NOT NULL
         OR summaryVersionId IS NULL
         OR summaryContent IS NULL
    `);

    if (Number(rows[0].count) > 0) {
      throw new Error(
        'Cannot undo this migration while code interviews exist.'
      );
    }

    await queryInterface.changeColumn(
      'Interviews',
      'summaryContent',
      {
        type: Sequelize.TEXT,
        allowNull: false,
      }
    );

    await queryInterface.changeColumn(
      'Interviews',
      'summaryVersionId',
      {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'SummaryVersions',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      }
    );

    await queryInterface.removeColumn(
      'Interviews',
      'repositorySnapshotId'
    );
  },
};