package handlers

import (
	"math"
	"net/http"
	"strconv"
	"strings"
	"time"

	"finance-portal/backend/internal/models"

	"github.com/gin-gonic/gin"
	"github.com/shopspring/decimal"
	"github.com/xuri/excelize/v2"
)

// RequireSuperAdmin ensures the authenticated user has the super_admin role.
func (h Handler) RequireSuperAdmin() gin.HandlerFunc {
	return func(c *gin.Context) {
		var u models.User
		if err := h.DB.Select("id, role").First(&u, uid(c)).Error; err != nil || u.Role != models.RoleSuperAdmin {
			c.AbortWithStatusJSON(http.StatusForbidden, gin.H{"error": "super admin access required"})
			return
		}
		c.Next()
	}
}

// SubmitQuestionnaire saves a public 5-question user feedback response.
func (h Handler) SubmitQuestionnaire(c *gin.Context) {
	var req struct {
		RespondentName     string `json:"respondentName"`
		OverallRating      int    `json:"overallRating"`
		EaseOfUse          string `json:"easeOfUse"`
		FavoriteFeature    string `json:"favoriteFeature"`
		DesignSatisfaction int    `json:"designSatisfaction"`
		WouldRecommend     string `json:"wouldRecommend"`
		Comments           string `json:"comments"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid questionnaire payload"})
		return
	}
	if req.OverallRating < 1 || req.OverallRating > 5 ||
		req.DesignSatisfaction < 1 || req.DesignSatisfaction > 5 ||
		strings.TrimSpace(req.EaseOfUse) == "" ||
		strings.TrimSpace(req.FavoriteFeature) == "" ||
		strings.TrimSpace(req.WouldRecommend) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "please answer all 5 required questions"})
		return
	}

	entry := models.QuestionnaireResponse{
		RespondentName:     strings.TrimSpace(req.RespondentName),
		OverallRating:      req.OverallRating,
		EaseOfUse:          strings.TrimSpace(req.EaseOfUse),
		FavoriteFeature:    strings.TrimSpace(req.FavoriteFeature),
		DesignSatisfaction: req.DesignSatisfaction,
		WouldRecommend:     strings.TrimSpace(req.WouldRecommend),
		Comments:           strings.TrimSpace(req.Comments),
		IPAddress:          c.ClientIP(),
	}
	if err := h.DB.Create(&entry).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to save response"})
		return
	}
	c.JSON(http.StatusCreated, entry)
}

// AdminOverview returns aggregate metrics for the Super Admin portal.
func (h Handler) AdminOverview(c *gin.Context) {
	var totalUsers int64
	var totalSuperAdmins int64
	var totalTransactions int64
	var totalResponses int64

	h.DB.Model(&models.User{}).Count(&totalUsers)
	h.DB.Model(&models.User{}).Where("role = ?", models.RoleSuperAdmin).Count(&totalSuperAdmins)
	h.DB.Model(&models.Transaction{}).Count(&totalTransactions)
	h.DB.Model(&models.QuestionnaireResponse{}).Count(&totalResponses)

	var responses []models.QuestionnaireResponse
	h.DB.Find(&responses)

	avgOverall := 0.0
	avgDesign := 0.0
	recommendYes := 0
	featureCounts := map[string]int{}

	for _, r := range responses {
		avgOverall += float64(r.OverallRating)
		avgDesign += float64(r.DesignSatisfaction)
		if strings.HasPrefix(strings.ToLower(r.WouldRecommend), "yes") {
			recommendYes++
		}
		if r.FavoriteFeature != "" {
			featureCounts[r.FavoriteFeature]++
		}
	}

	recommendRate := 0.0
	if len(responses) > 0 {
		n := float64(len(responses))
		avgOverall = math.Round((avgOverall/n)*10) / 10
		avgDesign = math.Round((avgDesign/n)*10) / 10
		recommendRate = math.Round((float64(recommendYes)/n)*1000) / 10
	}

	topFeature := "—"
	topCount := 0
	for f, cnt := range featureCounts {
		if cnt > topCount {
			topFeature = f
			topCount = cnt
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"totalUsers":        totalUsers,
		"totalSuperAdmins":  totalSuperAdmins,
		"totalTransactions": totalTransactions,
		"totalResponses":    totalResponses,
		"averageOverall":    avgOverall,
		"averageDesign":     avgDesign,
		"recommendRate":     recommendRate,
		"topFeature":        topFeature,
	})
}

type adminUserRow struct {
	ID               uint64    `json:"id"`
	FullName         string    `json:"fullName"`
	Email            string    `json:"email"`
	Role             string    `json:"role"`
	Currency         string    `json:"currency"`
	Phone            string    `json:"phone,omitempty"`
	TransactionCount int64     `json:"transactionCount"`
	AccountCount     int64     `json:"accountCount"`
	GoalCount        int64     `json:"goalCount"`
	CreatedAt        time.Time `json:"createdAt"`
}

// AdminUsers returns all registered users with activity counts.
func (h Handler) AdminUsers(c *gin.Context) {
	var users []models.User
	h.DB.Order("created_at desc, id desc").Find(&users)

	type countRow struct {
		UserID uint64
		Cnt    int64
	}
	txnCounts := map[uint64]int64{}
	var txnRows []countRow
	h.DB.Model(&models.Transaction{}).Select("user_id, count(*) as cnt").Group("user_id").Scan(&txnRows)
	for _, r := range txnRows {
		txnCounts[r.UserID] = r.Cnt
	}

	accCounts := map[uint64]int64{}
	var accRows []countRow
	h.DB.Model(&models.Account{}).Select("user_id, count(*) as cnt").Group("user_id").Scan(&accRows)
	for _, r := range accRows {
		accCounts[r.UserID] = r.Cnt
	}

	goalCounts := map[uint64]int64{}
	var goalRows []countRow
	h.DB.Model(&models.SavingsGoal{}).Select("user_id, count(*) as cnt").Group("user_id").Scan(&goalRows)
	for _, r := range goalRows {
		goalCounts[r.UserID] = r.Cnt
	}

	out := make([]adminUserRow, 0, len(users))
	for _, u := range users {
		role := u.Role
		if role == "" {
			role = models.RoleUser
		}
		out = append(out, adminUserRow{
			ID:               u.ID,
			FullName:         u.FullName,
			Email:            u.Email,
			Role:             role,
			Currency:         u.Currency,
			Phone:            u.Phone,
			TransactionCount: txnCounts[u.ID],
			AccountCount:     accCounts[u.ID],
			GoalCount:        goalCounts[u.ID],
			CreatedAt:        u.CreatedAt,
		})
	}
	c.JSON(http.StatusOK, out)
}

// AdminResponses returns all submitted public questionnaire responses (newest first).
func (h Handler) AdminResponses(c *gin.Context) {
	var responses []models.QuestionnaireResponse
	h.DB.Order("created_at desc, id desc").Find(&responses)
	c.JSON(http.StatusOK, responses)
}

// AdminExportResponses exports all public questionnaire responses as a formatted Excel (.xlsx) file.
func (h Handler) AdminExportResponses(c *gin.Context) {
	var responses []models.QuestionnaireResponse
	h.DB.Order("created_at desc, id desc").Find(&responses)

	f := excelize.NewFile()
	sheet := "User Responses"
	f.SetSheetName("Sheet1", sheet)

	headerStyle, _ := f.NewStyle(&excelize.Style{
		Font: &excelize.Font{Bold: true, Color: "#FFFFFF", Size: 11},
		Fill: excelize.Fill{Type: "pattern", Color: []string{"#312E81"}, Pattern: 1},
		Alignment: &excelize.Alignment{
			Horizontal: "center",
			Vertical:   "center",
		},
	})
	wrapStyle, _ := f.NewStyle(&excelize.Style{
		Alignment: &excelize.Alignment{
			Vertical: "top",
			WrapText: true,
		},
	})

	headers := []string{
		"ID",
		"Submitted By",
		"Overall Rating (1-5)",
		"Ease of Use",
		"Most Useful Feature",
		"Speed & Design (1-5)",
		"Would Recommend",
		"Comments",
		"Submitted At",
	}
	for i, hdr := range headers {
		cell, _ := excelize.CoordinatesToCellName(i+1, 1)
		_ = f.SetCellValue(sheet, cell, hdr)
		_ = f.SetCellStyle(sheet, cell, cell, headerStyle)
	}

	for idx, r := range responses {
		rowNum := idx + 2
		name := strings.TrimSpace(r.RespondentName)
		if name == "" {
			name = "Anonymous"
		}
		vals := []interface{}{
			r.ID,
			name,
			r.OverallRating,
			r.EaseOfUse,
			r.FavoriteFeature,
			r.DesignSatisfaction,
			r.WouldRecommend,
			r.Comments,
			r.CreatedAt.Format("2006-01-02 15:04:05"),
		}
		for colIdx, val := range vals {
			cell, _ := excelize.CoordinatesToCellName(colIdx+1, rowNum)
			_ = f.SetCellValue(sheet, cell, val)
			_ = f.SetCellStyle(sheet, cell, cell, wrapStyle)
		}
	}

	colWidths := map[string]float64{
		"A": 8, "B": 20, "C": 20, "D": 18, "E": 26, "F": 20, "G": 20, "H": 45, "I": 22,
	}
	for col, width := range colWidths {
		_ = f.SetColWidth(sheet, col, col, width)
	}
	_ = f.SetPanes(sheet, &excelize.Panes{
		Freeze:      true,
		YSplit:      1,
		TopLeftCell: "A2",
		ActivePane:  "bottomLeft",
	})

	c.Header("Content-Disposition", "attachment; filename=spendify_questionnaire_responses.xlsx")
	c.Header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
	_ = f.Write(c.Writer)
}

type adminUserTxn struct {
	ID           uint64          `json:"id"`
	CategoryName string          `json:"categoryName"`
	CategoryType string          `json:"categoryType"`
	Amount       decimal.Decimal `json:"amount"`
	Description  string          `json:"description"`
	Merchant     string          `json:"merchant,omitempty"`
	TxnDate      time.Time       `json:"txnDate"`
}

// AdminUserDetail returns full profile, financial summary, accounts, goals, recent transactions, and audit logs for a user.
func (h Handler) AdminUserDetail(c *gin.Context) {
	targetID, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil || targetID == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid user id"})
		return
	}

	var u models.User
	if err := h.DB.First(&u, targetID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "user not found"})
		return
	}
	if u.Role == "" {
		u.Role = models.RoleUser
	}

	var accounts []models.Account
	h.DB.Where("user_id = ?", targetID).Order("created_at desc").Find(&accounts)

	var goals []models.SavingsGoal
	h.DB.Where("user_id = ?", targetID).Order("created_at desc").Find(&goals)

	var budgetsCount, recurringCount, txnCount int64
	h.DB.Model(&models.Budget{}).Where("user_id = ?", targetID).Count(&budgetsCount)
	h.DB.Model(&models.RecurringTransaction{}).Where("user_id = ?", targetID).Count(&recurringCount)
	h.DB.Model(&models.Transaction{}).Where("user_id = ?", targetID).Count(&txnCount)

	var totalIncome, totalExpense decimal.Decimal
	h.DB.Model(&models.Transaction{}).
		Joins("JOIN categories ON categories.id = transactions.category_id").
		Where("transactions.user_id = ? AND categories.type = ?", targetID, "income").
		Select("COALESCE(SUM(transactions.amount), 0)").Scan(&totalIncome)
	h.DB.Model(&models.Transaction{}).
		Joins("JOIN categories ON categories.id = transactions.category_id").
		Where("transactions.user_id = ? AND categories.type = ?", targetID, "expense").
		Select("COALESCE(SUM(transactions.amount), 0)").Scan(&totalExpense)

	var recentTxns []adminUserTxn
	h.DB.Table("transactions").
		Select("transactions.id, categories.name AS category_name, categories.type AS category_type, transactions.amount, transactions.description, transactions.merchant, transactions.txn_date").
		Joins("LEFT JOIN categories ON categories.id = transactions.category_id").
		Where("transactions.user_id = ?", targetID).
		Order("transactions.txn_date desc, transactions.id desc").
		Limit(10).
		Scan(&recentTxns)

	var auditLogs []models.AuditLog
	h.DB.Where("user_id = ?", targetID).Order("created_at desc").Limit(10).Find(&auditLogs)

	c.JSON(http.StatusOK, gin.H{
		"user": u,
		"summary": gin.H{
			"totalIncome":      totalIncome,
			"totalExpense":     totalExpense,
			"netBalance":       totalIncome.Sub(totalExpense),
			"transactionCount": txnCount,
			"budgetCount":      budgetsCount,
			"recurringCount":   recurringCount,
		},
		"accounts":           accounts,
		"goals":              goals,
		"recentTransactions": recentTxns,
		"auditLogs":          auditLogs,
	})
}
