package models

import (
	"gorm.io/gorm"
)

// AutoMigrateAll 自动迁移所有数据库表结构
// 将所有模型的迁移功能集中管理，避免分散在各个文件中
func AutoMigrateAll(db *gorm.DB) error {
	// 按照依赖关系顺序进行迁移
	// 1. 先迁移基础模型（无外键依赖的表）
	if err := db.AutoMigrate(&User{}, &InvitationCode{}); err != nil {
		return err
	}
	
	// 2. 迁移图片相关模型
	if err := MigrateImages(db); err != nil {
		return err
	}
	
	// 3. 迁移活动记录模型（依赖于Image和User表）
	if err := MigrateActivities(db); err != nil {
		return err
	}
	
	return nil
}