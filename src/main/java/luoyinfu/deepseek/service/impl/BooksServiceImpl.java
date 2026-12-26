package luoyinfu.deepseek.service.impl;

import com.baomidou.mybatisplus.spring.service.impl.ServiceImpl;
import luoyinfu.deepseek.entity.Books;
import luoyinfu.deepseek.service.BooksService;
import luoyinfu.deepseek.mapper.BooksMapper;
import org.springframework.stereotype.Service;

/**
* @author luoyinfu
* @description 针对表【books】的数据库操作Service实现
* @createDate 2026-12-20 19:10:58
*/
@Service
public class BooksServiceImpl extends ServiceImpl<BooksMapper, Books>
    implements BooksService{

}




