'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class RepositorySnapshot extends Model {
    static associate(models) {
      RepositorySnapshot.belongsTo(models.Project, {
        foreignKey: 'projectId',
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      });

      RepositorySnapshot.hasMany(models.RepositoryFile, {
        foreignKey: 'snapshotId',
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      });

      RepositorySnapshot.hasMany(models.Interview, {
        foreignKey: 'repositorySnapshotId',
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      });
    }
  }

  RepositorySnapshot.init({
    projectId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    owner: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    repositoryName: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    branch: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    commitSha: {
      type: DataTypes.STRING(40),
      allowNull: false,
    },
  }, {
    sequelize,
    modelName: 'RepositorySnapshot',
  });

  return RepositorySnapshot;
};