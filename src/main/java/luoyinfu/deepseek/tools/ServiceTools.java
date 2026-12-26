package luoyinfu.deepseek.tools;


import com.baomidou.mybatisplus.extension.toolkit.Db;
import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import luoyinfu.deepseek.entity.Books;
import luoyinfu.deepseek.entity.OrderItems;
import luoyinfu.deepseek.entity.Orders;
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Component
public class ServiceTools {

    @Tool(description = "根据模糊字段搜索书籍，比如作者、标题等")
    public String searchBook(@ToolParam(description = "书籍作者",required = false) String author,
                             @ToolParam(description = "书籍标题",required = false) String title) {
        return Db.lambdaQuery(Books.class)
                .like(title != null, Books::getTitle, title)
                .like(author != null, Books::getAuthor, author)
                .list().toString();
    }

    @Tool(description = "根据书籍ID查询书籍信息")
    public String getBookById(@ToolParam(description = "书籍ID") Long id) {
        if(id==null||id<=0){
            throw new IllegalArgumentException("书籍ID不能为空");
        }

        List<Books> list = Db.lambdaQuery(Books.class)
                .eq( Books::getId, id).list();
        if(list.isEmpty()){
            throw new IllegalArgumentException("该书籍不存在");
        }
        return list.toString();
    }

    @Tool(description = "根据种类查询书籍信息")
    public String getBookByCategory(@ToolParam(description = "书籍种类") String category) {
        if(category==null||category.isEmpty()){
            throw new IllegalArgumentException("书籍种类不能为空");
        }
        List<Books> list = Db.lambdaQuery(Books.class)
                .eq(Books::getCategory, category).list();
        if(list.isEmpty()){
            throw new IllegalArgumentException("该种类书籍不存在");
        }
        return list.toString();
    }

    @Transactional(rollbackFor = Exception.class)
    @Tool(description = "创建订单")
    public String createOrder(@ToolParam(description = "用户名") String name,
                              @ToolParam(description = "书籍ID") Integer bookId,
                              @ToolParam(description = "订单金额") BigDecimal totalAmount,
                              @ToolParam(description = "订单状态") String status,
                              @ToolParam(description = "书籍数量") Integer quantity,
                              @ToolParam(description = "书籍单价") BigDecimal price
   ) {
        if(name==null||name.isEmpty()){
            throw new IllegalArgumentException("用户名不能为空");
        }
        if(bookId==null||bookId<=0){
            throw new IllegalArgumentException("书籍ID不能为空");
        }
        if(totalAmount==null||totalAmount.compareTo(BigDecimal.ZERO)<=0){
            throw new IllegalArgumentException("订单金额不能为空");
        }
        if(status==null||status.isEmpty()){
            throw new IllegalArgumentException("订单状态不能为空");
        }
        if(quantity==null||quantity<=0){
            throw new IllegalArgumentException("书籍数量不能为空");
        }
        if(price==null||price.compareTo(BigDecimal.ZERO)<=0){
            throw new IllegalArgumentException("书籍单价不能为空");
        }
        List<Books> list = Db.lambdaQuery(Books.class).eq(Books::getId, bookId)
                .eq(Books::getPrice, price)
                .list();
        if(list.isEmpty()){
            throw new IllegalArgumentException("该书籍不存在");
        }
        if(totalAmount.compareTo(price.multiply(new BigDecimal(quantity)))!=0){
            throw new IllegalArgumentException("订单金额与书籍数量*书籍单价不一致");
        }
        //扣除库存
        List<Books> listBooks = Db.lambdaQuery(Books.class).eq(Books::getId, bookId).list();
        if(listBooks.isEmpty()){
            throw new IllegalArgumentException("该书籍不存在");
        }else if(listBooks.get(0).getStock()<quantity){
            throw new IllegalArgumentException("库存不足");
        }else{
            boolean update = Db.lambdaUpdate(Books.class).set(Books::getStock, listBooks.get(0).getStock() - quantity).eq(Books::getId, bookId).update();
            if(!update){
                throw new IllegalArgumentException("库存更新失败");
            }
        }
        // 插入订单
        Orders orders = Orders.builder()
                .name(name)
                .bookId(bookId)
                .totalAmount(totalAmount)
                .status(status)
                .createTime(LocalDateTime.now())
                .build();
        boolean save = Db.save(orders);
        // 插入订单明细
        OrderItems orderItems = OrderItems.builder()
                .quantity(quantity)
                .bookId(bookId)
                .price(price)
                .orderId(orders.getId())
                .build();
        boolean update = Db.save(orderItems);


        if (!save || !update) {
             throw new IllegalArgumentException("订单创建失败");
        }



        return "订单创建成功"+orders.getId();


    }

    @Tool(description = "查询订单，一定要有id才能查询")
    public String getOrder(@ToolParam(description = "订单ID") Long id) {
        if(id==null){
            throw new IllegalArgumentException("订单ID不能为空");
        }
        // 查询订单
        List<Orders> list1 = Db.lambdaQuery(Orders.class)
                .eq(Orders::getId, id).list();
        if (list1.isEmpty()) {
             throw new IllegalArgumentException("订单不存在");
        }
        // 查询订单明细
        List<OrderItems> list2 = Db.lambdaQuery(OrderItems.class)
                .eq(OrderItems::getOrderId, list1.get(0).getId())
                .list();
        return list1.get(0).toString() + list2.toString();

    }
}