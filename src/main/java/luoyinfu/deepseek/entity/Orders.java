package luoyinfu.deepseek.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 订单表 orders（字段与数据库 deepseek_app.orders 一一对应）
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@TableName(value = "orders")
public class Orders {

    /**
     * 主键 id BIGINT AUTO_INCREMENT
     */
    @TableId(value = "id", type = IdType.AUTO)
    private Integer id;

    /**
     * 用户名 name VARCHAR(64)
     */
    @TableField("name")
    private String name;

    /**
     * 订单状态 status VARCHAR(20)
     */
    @TableField("status")
    private String status;

    /**
     * 订单总价 total_amount DECIMAL(10,2)
     */
    @TableField("total_amount")
    private BigDecimal totalAmount;

    /**
     * 下单时间 create_time DATETIME
     */
    @TableField("create_time")
    private LocalDateTime createTime;

    /**
     * 关联图书ID book_id INT
     */
    @TableField("book_id")
    private Integer bookId;
}