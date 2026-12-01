'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
    class Interview extends Model {
        static associate(models) {
            Interview.belongsTo(models.Project, {
                foreignKey: 'projectId'
            });

            Interview.belongsTo(models.SummaryVersion, {
                foreignKey: 'summaryVersionId'
            });

            Interview.hasMany(models.InterviewQuestion, {
                foreignKey: 'interviewId'
            });

            Interview.belongsTo(models.RepositorySnapshot, {
                foreignKey: 'repositorySnapshotId',
                onUpdate: 'CASCADE',
                onDelete: 'RESTRICT',
            });
        }
    }

    Interview.init(
        {
            projectId: {
                type: DataTypes.INTEGER,
                allowNull: false
            },

            summaryVersionId: {
                type: DataTypes.INTEGER,
                allowNull: true
            },

            summaryContent: {
                type: DataTypes.TEXT,
                allowNull: true,
                validate: {
                    notEmpty: true
                }
            },

            status: {
                type: DataTypes.ENUM('in_progress', 'completed'),
                allowNull: false,
                defaultValue: 'in_progress'
            },

            repositorySnapshotId: {
                type: DataTypes.INTEGER,
                allowNull: true,
            },
        },
        {
            sequelize,
            modelName: 'Interview',
            tableName: 'Interviews'
        }
    );

    return Interview;
};