package database

import (
	"finance-portal/backend/internal/config"
	"finance-portal/backend/internal/models"
	"fmt"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/driver/mysql"
	"gorm.io/gorm"
	"os"
	"strings"
)

func Connect(c config.Config) (*gorm.DB, error) {
	db, e := gorm.Open(mysql.New(mysql.Config{
		DSN:               c.DSN,
		DefaultStringSize: 191,
	}), &gorm.Config{})
	if e != nil {
		return nil, fmt.Errorf("database connection: %w", e)
	}
	return db, e
}
func Migrate(db *gorm.DB) error {
	for _, m := range []interface{}{
		&models.User{},
		&models.Category{},
		&models.Transaction{},
		&models.Budget{},
		&models.Account{},
		&models.RecurringTransaction{},
		&models.SavingsGoal{},
		&models.ImportLog{},
		&models.AuditLog{},
		&models.QuestionnaireResponse{},
	} {
		if err := db.AutoMigrate(m); err != nil {
			fmt.Printf("AutoMigrate non-fatal warning (%T): %v\n", m, err)
		}
	}

	// Explicitly ensure new columns exist even if TiDB/MySQL skips AutoMigrate on a duplicate index
	if !db.Migrator().HasColumn(&models.User{}, "Role") {
		if err := db.Migrator().AddColumn(&models.User{}, "Role"); err != nil {
			fmt.Printf("AddColumn users.role warning: %v\n", err)
		}
	}
	if !db.Migrator().HasColumn(&models.QuestionnaireResponse{}, "RespondentName") {
		if err := db.Migrator().AddColumn(&models.QuestionnaireResponse{}, "RespondentName"); err != nil {
			fmt.Printf("AddColumn questionnaire_responses.respondent_name warning: %v\n", err)
		}
	}

	// Ensure existing users have a non-empty role
	_ = db.Model(&models.User{}).Where("role = '' OR role IS NULL").Update("role", models.RoleUser).Error

	// Seed default Super Admin account if it does not exist yet
	if err := EnsureSuperAdmin(db); err != nil {
		fmt.Printf("EnsureSuperAdmin non-fatal warning: %v\n", err)
	}

	return db.Exec(`
		UPDATE recurring_transactions AS rt
		SET last_run_at = (
			SELECT MAX(t.txn_date)
			FROM transactions AS t
			WHERE t.user_id = rt.user_id
				AND t.category_id = rt.category_id
				AND t.amount = rt.amount
				AND t.description = CONCAT('[Auto] ', rt.title)
		)
		WHERE rt.last_run_at IS NULL
			AND EXISTS (
				SELECT 1
				FROM transactions AS t
				WHERE t.user_id = rt.user_id
					AND t.category_id = rt.category_id
					AND t.amount = rt.amount
					AND t.description = CONCAT('[Auto] ', rt.title)
			)
	`).Error
}

// EnsureSuperAdmin creates (or promotes) the default super admin account so the admin portal is always accessible.
func EnsureSuperAdmin(db *gorm.DB) error {
	email := strings.ToLower(strings.TrimSpace(os.Getenv("SUPER_ADMIN_EMAIL")))
	if email == "" {
		email = "admin@spendify.app"
	}
	password := os.Getenv("SUPER_ADMIN_PASSWORD")
	if password == "" {
		password = "Admin@1234"
	}
	fullName := strings.TrimSpace(os.Getenv("SUPER_ADMIN_NAME"))
	if fullName == "" {
		fullName = "Super Admin"
	}

	var existing models.User
	if err := db.Where("email = ?", email).First(&existing).Error; err == nil {
		if existing.Role != models.RoleSuperAdmin {
			return db.Model(&existing).Update("role", models.RoleSuperAdmin).Error
		}
		return nil
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(password), 12)
	if err != nil {
		return err
	}
	admin := models.User{
		FullName:     fullName,
		Email:        email,
		PasswordHash: string(hash),
		Role:         models.RoleSuperAdmin,
		Currency:     "INR",
	}
	return db.Create(&admin).Error
}
