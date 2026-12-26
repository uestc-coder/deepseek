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

/**
 * 订单明细表 order_items（字段与数据库 deepseek_app.order_items 一一对应）
 */
@Data
@TableName(value = "order_items")
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class OrderItems {

    /**
     * 主键 id BIGINT AUTO_INCREMENT
     */
    @TableId(value = "id", type = IdType.AUTO)
    private Long id;

    /**
     * 关联订单ID order_id BIGINT
     */
    @TableField("order_id")
    private Integer orderId;

    /**
     * 关联图书ID book_id BIGINT
     */
    @TableField("book_id")
    private Integer bookId;

    /**
     * 数量 quantity INT
     */
    @TableField("quantity")
    private Integer quantity;

    /**
     * 下单时的单价 price DECIMAL(10,2)
     */
    @TableField("price")
    private BigDecimal price;
}