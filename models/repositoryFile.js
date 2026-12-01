'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class RepositoryFile extends Model {
    static associate(models) {
      RepositoryFile.belongsTo(models.RepositorySnapshot, {
        foreignKey: 'snapshotId',
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      });
    }
  }

  RepositoryFile.init({
    snapshotId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    path: {
      type: DataTypes.STRING(512),
      allowNull: false,
    },
    blobSha: {
      type: DataTypes.STRING(40),
      allowNull: false,
    },
    sizeBytes: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
    },
    content: {
      type: DataTypes.TEXT('medium'),
      allowNull: false,
    },
  }, {
    sequelize,
    modelName: 'RepositoryFile',
    indexes: [
      {
        unique: true,
        fields: ['snapshotId', 'path'],
      },
    ],
  });

  return RepositoryFile;
};