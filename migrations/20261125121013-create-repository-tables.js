'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('RepositorySnapshots', {
      id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      projectId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'Projects',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      owner: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      repositoryName: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      branch: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      commitSha: {
        type: Sequelize.STRING(40),
        allowNull: false,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
      },
    });

    await queryInterface.createTable('RepositoryFiles', {
      id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      snapshotId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'RepositorySnapshots',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      path: {
        type: Sequelize.STRING(512),
        allowNull: false,
      },
      blobSha: {
        type: Sequelize.STRING(40),
        allowNull: false,
      },
      sizeBytes: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
      },
      content: {
        type: Sequelize.TEXT('medium'),
        allowNull: false,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
      },
    });

    await queryInterface.addIndex(
      'RepositoryFiles',
      ['snapshotId', 'path'],
      {
        unique: true,
        name: 'repository_files_snapshot_path_unique',
      }
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable('RepositoryFiles');
    await queryInterface.dropTable('RepositorySnapshots');
  },
};